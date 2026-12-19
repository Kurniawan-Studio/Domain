use axum::{Json, Router, extract::State, http::StatusCode, routing::get};

use crate::{
    AppState,
    models::{HealthResponse, PublicConfigResponse},
    security::{self, RateLimiter},
};

pub fn router(state: AppState) -> Router {
    router_with_limiter(state, RateLimiter::from_env())
}

/// Exposed for tests that need a deliberately tiny request budget.
fn router_with_limiter(state: AppState, limiter: RateLimiter) -> Router {
    security::apply_security_layers(routes(state), limiter)
}

fn routes(state: AppState) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/config", get(public_config))
        .with_state(state)
}

pub fn health_router(state: AppState) -> Router {
    security::apply_security_layers(
        Router::new()
            .route("/health", get(health))
            .route("/api/health", get(health))
            .with_state(state),
        RateLimiter::from_env(),
    )
}

pub fn config_router(state: AppState) -> Router {
    security::apply_security_layers(
        Router::new()
            .route("/config", get(public_config))
            .route("/api/config", get(public_config))
            .with_state(state),
        RateLimiter::from_env(),
    )
}

async fn health(State(state): State<AppState>) -> (StatusCode, Json<HealthResponse>) {
    let database = state.database.health().await;
    let is_healthy = database.status != "invalid" && database.status != "unavailable";

    (
        if is_healthy {
            StatusCode::OK
        } else {
            StatusCode::SERVICE_UNAVAILABLE
        },
        Json(HealthResponse {
            status: if is_healthy { "ok" } else { "degraded" },
            service: "ai-code-editor-backend",
            version: env!("CARGO_PKG_VERSION"),
            database,
            ai_configured: state.ai_configured,
        }),
    )
}

async fn public_config(State(state): State<AppState>) -> Json<PublicConfigResponse> {
    Json(PublicConfigResponse {
        database_configured: state.database.is_configured(),
        ai_configured: state.ai_configured,
        features: vec!["health", "neon-ready", "local-project-foundation"],
    })
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use axum::{body::Body, http::Request};
    use tower::ServiceExt;

    use super::*;
    use crate::database::Database;

    fn test_state() -> AppState {
        AppState {
            database: Database::from_database_url(None),
            ai_configured: false,
        }
    }

    async fn get(app: &Router, path: &str) -> axum::response::Response {
        app.clone()
            .oneshot(Request::get(path).body(Body::empty()).unwrap())
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn health_is_available_without_a_database() {
        let response = get(&router(test_state()), "/api/health").await;

        assert_eq!(response.status(), StatusCode::OK);
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let value: serde_json::Value = serde_json::from_slice(&body).unwrap();

        assert_eq!(value["status"], "ok");
        assert_eq!(value["database"]["status"], "not_configured");
        assert_eq!(value["ai_configured"], false);
    }

    #[tokio::test]
    async fn public_config_never_exposes_credentials() {
        let state = AppState {
            database: Database::from_database_url(None),
            ai_configured: true,
        };
        let response = get(&router(state), "/api/config").await;

        assert_eq!(response.status(), StatusCode::OK);
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let value: serde_json::Value = serde_json::from_slice(&body).unwrap();

        assert_eq!(value["ai_configured"], true);
        assert!(value.get("ai_api_key").is_none());
        assert!(value.get("database_url").is_none());
        assert!(value.get("ai_base_url").is_none());
    }

    #[tokio::test]
    async fn every_response_carries_the_hardening_headers() {
        let response = get(&router(test_state()), "/api/health").await;
        let headers = response.headers();

        assert_eq!(
            headers
                .get("x-content-type-options")
                .map(|v| v.to_str().unwrap()),
            Some("nosniff")
        );
        assert_eq!(
            headers.get("x-frame-options").map(|v| v.to_str().unwrap()),
            Some("DENY")
        );
        assert_eq!(
            headers.get("referrer-policy").map(|v| v.to_str().unwrap()),
            Some("no-referrer")
        );
        assert_eq!(
            headers.get("cache-control").map(|v| v.to_str().unwrap()),
            Some("no-store")
        );

        let csp = headers
            .get("content-security-policy")
            .expect("CSP header missing")
            .to_str()
            .unwrap()
            .to_owned();
        assert!(csp.contains("frame-ancestors 'none'"));
        assert!(csp.contains("default-src 'none'"));
    }

    #[tokio::test]
    async fn cross_origin_requests_are_not_enabled() {
        let response = get(&router(test_state()), "/api/health").await;
        let headers = response.headers();

        assert!(headers.get("access-control-allow-origin").is_none());
        assert!(headers.get("access-control-allow-credentials").is_none());
        assert!(headers.get("access-control-allow-headers").is_none());
    }

    #[tokio::test]
    async fn rate_limit_rejects_once_the_budget_is_spent() {
        let app = router_with_limiter(test_state(), RateLimiter::new(2, Duration::from_secs(60)));

        assert_eq!(get(&app, "/api/health").await.status(), StatusCode::OK);
        assert_eq!(get(&app, "/api/health").await.status(), StatusCode::OK);

        let rejected = get(&app, "/api/health").await;
        assert_eq!(rejected.status(), StatusCode::TOO_MANY_REQUESTS);
        assert_eq!(
            rejected
                .headers()
                .get("retry-after")
                .map(|v| v.to_str().unwrap()),
            Some("30")
        );
    }

    #[tokio::test]
    async fn rate_limit_keys_are_per_client() {
        let app = router_with_limiter(test_state(), RateLimiter::new(1, Duration::from_secs(60)));

        let first = app
            .clone()
            .oneshot(
                Request::get("/api/health")
                    .header("x-real-ip", "198.51.100.7")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(first.status(), StatusCode::OK);

        let same_client = app
            .clone()
            .oneshot(
                Request::get("/api/health")
                    .header("x-real-ip", "198.51.100.7")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(same_client.status(), StatusCode::TOO_MANY_REQUESTS);

        let other_client = app
            .clone()
            .oneshot(
                Request::get("/api/health")
                    .header("x-real-ip", "198.51.100.8")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(other_client.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn unknown_routes_are_not_exposed() {
        let response = get(&router(test_state()), "/api/secret").await;

        assert_eq!(response.status(), StatusCode::NOT_FOUND);
        assert_eq!(
            response
                .headers()
                .get("x-content-type-options")
                .map(|v| v.to_str().unwrap()),
            Some("nosniff")
        );
    }
}
