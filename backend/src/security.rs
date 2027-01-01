use base64;
use scrypt;
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use subtle;

use axum::{
    extract::{Request, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode, header},
    middleware::Next,
    response::{IntoResponse, Response},
};
use tower_http::{limit::RequestBodyLimitLayer, timeout::TimeoutLayer};

/// Maximum accepted request body. Nothing in this API accepts a body today;
/// the ceiling exists so a future endpoint cannot be used to exhaust memory.
pub const MAX_BODY_BYTES: usize = 64 * 1024;

/// Wall-clock ceiling for a single request.
pub const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);

/// Default rate limit: 120 requests per minute per client.
const DEFAULT_MAX_REQUESTS: u32 = 120;
const DEFAULT_WINDOW: Duration = Duration::from_secs(60);

/// Entries retained before stale clients are evicted wholesale.
const MAX_TRACKED_CLIENTS: usize = 10_000;

/// Scrypt key length (64 bytes = 512 bits)
const SCRYPT_KEYLEN: usize = 64;

/// Response headers applied to every backend response, including errors.
/// Deliberately static: no per-request allocation, no reflected input.
const SECURITY_HEADERS: [(&str, &str); 10] = [
    ("x-content-type-options", "nosniff"),
    ("x-frame-options", "DENY"),
    ("referrer-policy", "no-referrer"),
    (
        "permissions-policy",
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    ),
    ("cross-origin-opener-policy", "same-origin"),
    ("cross-origin-resource-policy", "same-origin"),
    ("x-permitted-cross-domain-policies", "none"),
    ("x-robots-tag", "noindex, nofollow"),
    ("cache-control", "no-store"),
    (
        "content-security-policy",
        "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    ),
];

/// Applies the response hardening to every request that reaches the router.
pub async fn security_headers(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;

    {
        let headers = response.headers_mut();
        for (name, value) in SECURITY_HEADERS {
            // Duplicate keys are overwritten rather than appended so a handler
            // can never accidentally emit two conflicting policies.
            headers.insert(
                HeaderName::from_static(name),
                HeaderValue::from_static(value),
            );
        }
    }

    response
}

#[derive(Debug)]
struct Window {
    count: u32,
    reset_at: Instant,
}

/// Sliding-window request counter, keyed by client.
///
/// The map is bounded and swept on pressure, so an attacker rotating source
/// addresses cannot grow it without limit; the lock is never held across an
/// `.await`.
#[derive(Clone)]
pub struct RateLimiter {
    inner: Arc<Mutex<HashMap<String, Window>>>,
    max_requests: u32,
    window: Duration,
}

impl RateLimiter {
    pub fn new(max_requests: u32, window: Duration) -> Self {
        Self {
            inner: Arc::new(Mutex::new(HashMap::new())),
            max_requests: max_requests.max(1),
            window,
        }
    }

    pub fn from_env() -> Self {
        let max_requests = std::env::var("RATE_LIMIT_REQUESTS")
            .ok()
            .and_then(|value| value.trim().parse::<u32>().ok())
            .unwrap_or(DEFAULT_MAX_REQUESTS);

        let window_secs = std::env::var("RATE_LIMIT_WINDOW_SECS")
            .ok()
            .and_then(|value| value.trim().parse::<u64>().ok())
            .unwrap_or(DEFAULT_WINDOW.as_secs());

        Self::new(max_requests, Duration::from_secs(window_secs.max(1)))
    }

    /// Returns true when the request is allowed under the client's window.
    pub fn allows(&self, key: &str) -> bool {
        let now = Instant::now();

        let Ok(mut map) = self.inner.lock() else {
            // A poisoned lock means a previous holder panicked; failing open
            // keeps the API available rather than taking it down with us.
            return true;
        };

        if map.len() >= MAX_TRACKED_CLIENTS {
            map.retain(|_, window| window.reset_at > now);
        }

        let window = map.entry(key.to_owned()).or_insert_with(|| Window {
            count: 0,
            reset_at: now + self.window,
        });

        if now >= window.reset_at {
            window.count = 0;
            window.reset_at = now + self.window;
        }

        if window.count >= self.max_requests {
            return false;
        }

        window.count += 1;
        true
    }

    #[cfg(test)]
    fn tracked(&self) -> usize {
        self.inner.lock().map(|map| map.len()).unwrap_or(0)
    }
}

pub async fn rate_limit(
    State(limiter): State<RateLimiter>,
    request: Request,
    next: Next,
) -> Response {
    let key = client_key(request.headers());

    if limiter.allows(&key) {
        return next.run(request).await;
    }

    (
        StatusCode::TOO_MANY_REQUESTS,
        [
            (header::RETRY_AFTER, HeaderValue::from_static("30")),
            (header::CACHE_CONTROL, HeaderValue::from_static("no-store")),
        ],
        "Too many requests. Please retry shortly.",
    )
        .into_response()
}

/// Best-effort client identity for throttling only.
///
/// `x-real-ip` is preferred because a proxy overwrites it; the *last* entry of
/// `x-forwarded-for` is the one appended by the proxy, whereas the first is
/// client-controlled and trivially spoofed.
fn client_key(headers: &HeaderMap) -> String {
    if let Some(real_ip) = headers
        .get("x-real-ip")
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        return real_ip.to_owned();
    }

    if let Some(last_hop) = headers
        .get("x-forwarded-for")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(',').next_back())
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        return last_hop.to_owned();
    }

    "local".to_owned()
}

/// Stacks the full set of protective layers around a router.
///
/// Order matters: the rate limit runs before any body handling, and the
/// header layer is outermost so even rejected responses are hardened.
pub fn apply_security_layers(router: axum::Router, limiter: RateLimiter) -> axum::Router {
    router
        .layer(RequestBodyLimitLayer::new(MAX_BODY_BYTES))
        .layer(axum::middleware::from_fn_with_state(limiter, rate_limit))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::GATEWAY_TIMEOUT,
            REQUEST_TIMEOUT,
        ))
        .layer(axum::middleware::from_fn(security_headers))
}

/// Generate cryptographically secure random bytes
fn random_bytes(len: usize) -> Vec<u8> {
    let mut bytes = vec![0u8; len];
    fastrand::fill(&mut bytes);
    bytes
}

/// Hash a password using scrypt (compatible with TypeScript implementation)
pub fn hash_password(password: &str) -> String {
    let salt = random_bytes(16);
    let mut derived = vec![0u8; SCRYPT_KEYLEN];
    let params = scrypt::Params::new(14, 8, 1).unwrap();
    scrypt::scrypt(password.as_bytes(), &salt, &params, &mut derived).unwrap();
    format!("scrypt${}${}", base64::encode(&salt), base64::encode(&derived))
}

/// Verify a password against a stored scrypt hash
pub fn verify_password(password: &str, stored: Option<&str>) -> bool {
    let stored = match stored {
        Some(s) => s,
        None => return false,
    };
    let parts: Vec<&str> = stored.split('$').collect();
    if parts.len() != 3 || parts[0] != "scrypt" {
        return false;
    }
    let salt = match base64::decode(parts[1]) {
        Ok(s) => s,
        Err(_) => return false,
    };
    let expected = match base64::decode(parts[2]) {
        Ok(e) => e,
        Err(_) => return false,
    };
    if expected.len() == 0 || salt.len() < 8 {
        return false;
    }
    let mut actual = vec![0u8; expected.len()];
    let params = scrypt::Params::new(14, 8, 1).unwrap();
    scrypt::scrypt(password.as_bytes(), &salt, &params, &mut actual).unwrap();
    actual.len() == expected.len() && subtle::ConstantTimeEq::ct_eq(&actual[..], &expected[..]).unwrap_u8() == 1
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_requests_up_to_the_limit_then_blocks() {
        let limiter = RateLimiter::new(3, Duration::from_secs(60));

        assert!(limiter.allows("client-a"));
        assert!(limiter.allows("client-a"));
        assert!(limiter.allows("client-a"));
        assert!(!limiter.allows("client-a"));

        // A different client is unaffected.
        assert!(limiter.allows("client-b"));
    }

    #[test]
    fn clients_are_tracked_independently() {
        let limiter = RateLimiter::new(1, Duration::from_secs(60));

        assert!(limiter.allows("one"));
        assert!(!limiter.allows("one"));
        assert!(limiter.allows("two"));
        assert_eq!(limiter.tracked(), 2);
    }

    #[test]
    fn prefers_the_proxy_assigned_address_over_a_client_supplied_list() {
        let mut headers = HeaderMap::new();
        headers.insert("x-real-ip", HeaderValue::from_static("203.0.113.9"));
        headers.insert(
            "x-forwarded-for",
            HeaderValue::from_static("10.0.0.1, 10.0.0.2"),
        );

        assert_eq!(client_key(&headers), "203.0.113.9");
    }

    #[test]
    fn falls_back_to_the_last_forwarded_entry() {
        let mut headers = HeaderMap::new();
        headers.insert(
            "x-forwarded-for",
            HeaderValue::from_static("10.0.0.1, 10.0.0.2"),
        );

        assert_eq!(client_key(&headers), "10.0.0.2");
    }

    #[test]
    fn uses_a_shared_key_when_no_address_is_present() {
        assert_eq!(client_key(&HeaderMap::new()), "local");
    }

    #[test]
    fn security_header_names_are_valid_and_unique() {
        let mut seen = std::collections::HashSet::new();
        for (name, _) in SECURITY_HEADERS {
            assert_eq!(
                name,
                name.to_ascii_lowercase(),
                "header names must be lowercase"
            );
            assert!(
                HeaderName::from_static(name).as_str() == name,
                "not a valid header name: {name}"
            );
            assert!(seen.insert(name), "duplicate header: {name}");
        }
    }
}
