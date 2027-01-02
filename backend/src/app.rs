use axum::{
    Json, Router,
    extract::{Path, Query, State, rejection::JsonRejection},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
};
use base64::Engine as _;
use hmac::{Hmac, Mac};
use serde::Deserialize;
use sha2::Sha256;
use tower_http::{limit::RequestBodyLimitLayer, timeout::TimeoutLayer};
use uuid::Uuid;

use crate::{
    AppState,
    learning::{EngineError, GoalRequest},
    security::{self, MAX_BODY_BYTES, REQUEST_TIMEOUT, RateLimiter, security_headers},
};

type HmacSha256 = Hmac<Sha256>;

pub fn router(state: AppState) -> Router {
    security::apply_security_layers(routes(state), RateLimiter::from_env())
}

fn routes(state: AppState) -> Router {
    Router::new()
        .route("/api/v1/health", get(health))
        .route("/api/v1/tracks", get(list_tracks))
        .route("/api/v1/tracks/{track}", get(get_track))
        .route("/api/v1/tracks/{track}/topics/{topic}", get(get_topic))
        .route(
            "/api/v1/tracks/{track}/topics/{topic}/code-attempts",
            post(submit_code_attempt),
        )
        .route("/api/v1/concepts", get(list_concepts))
        .route("/api/v1/concepts/{id}", get(get_concept))
        .route("/api/v1/concepts/{id}/introduce", post(introduce))
        .route("/api/v1/concepts/{id}/attempts", post(submit_attempt))
        .route("/api/v1/goal", post(set_goal))
        .route(
            "/api/v1/tracks/{track}/select",
            post(select_track).delete(cancel_track),
        )
        .route("/api/v1/progress", get(progress))
        .route("/api/v1/reviews/due", get(due_reviews))
        .route("/api/v1/reviews/upcoming", get(upcoming_reviews))
        .route("/api/v1/analytics", get(analytics))
        .route("/api/v1/graph", get(knowledge_graph))
        .route("/api/v1/graph/path", get(learning_path))
        .with_state(state)
}

/// Single-function router for the Vercel `api/learning.rs` entrypoint.
pub fn learning_router(state: AppState) -> Router {
    security::apply_security_layers(
        Router::new()
            .route("/api/v1/tracks", get(list_tracks))
            .route("/api/v1/tracks/{track}", get(get_track))
            .route("/api/v1/tracks/{track}/topics/{topic}", get(get_topic))
            .route(
                "/api/v1/tracks/{track}/topics/{topic}/code-attempts",
                post(submit_code_attempt),
            )
            .route("/api/v1/concepts", get(list_concepts))
            .route("/api/v1/concepts/{id}", get(get_concept))
            .route("/api/v1/concepts/{id}/introduce", post(introduce))
            .route("/api/v1/concepts/{id}/attempts", post(submit_attempt))
            .route("/api/v1/goal", post(set_goal))
            .route(
                "/api/v1/tracks/{track}/select",
                post(select_track).delete(cancel_track),
            )
            .route("/api/v1/progress", get(progress))
            .route("/api/v1/reviews/due", get(due_reviews))
            .route("/api/v1/reviews/upcoming", get(upcoming_reviews))
            .route("/api/v1/analytics", get(analytics))
            .route("/api/v1/graph", get(knowledge_graph))
            .route("/api/v1/graph/path", get(learning_path))
            .with_state(state),
        RateLimiter::from_env(),
    )
}

/// Health-only router for the Vercel `api/health.rs` entrypoint.
pub fn health_router(state: AppState) -> Router {
    // Health endpoint should not be rate limited - it's a health check
    // State is required for router but health check doesn't use database
    Router::new()
        .route("/api/v1/health", get(health))
        .with_state(state)
        .layer(RequestBodyLimitLayer::new(MAX_BODY_BYTES))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::GATEWAY_TIMEOUT,
            REQUEST_TIMEOUT,
        ))
        .layer(axum::middleware::from_fn(security_headers))
}

#[derive(Debug, Deserialize)]
struct UserQuery {
    #[serde(default)]
    days: Option<i64>,
    #[serde(default)]
    limit: Option<usize>,
    #[serde(default)]
    target: Option<String>,
}

type ApiError = (StatusCode, Json<serde_json::Value>);

fn api_error(status: StatusCode, message: impl Into<String>) -> ApiError {
    (status, Json(serde_json::json!({ "error": message.into() })))
}

/// Convert extractor rejections (malformed/missing JSON fields) into the same
/// `{ "error": ... }` JSON envelope used by every other API failure.
fn json_body<T>(body: Result<Json<T>, JsonRejection>) -> Result<T, ApiError> {
    match body {
        Ok(Json(value)) => Ok(value),
        Err(rejection) => {
            let status = rejection.status();
            let message = if status == StatusCode::PAYLOAD_TOO_LARGE {
                "Permintaan terlalu besar"
            } else {
                "Body JSON tidak valid"
            };
            Err(api_error(status, message))
        }
    }
}

fn engine_error(error: EngineError) -> ApiError {
    match &error {
        EngineError::NotFound(_) => api_error(StatusCode::NOT_FOUND, error.to_string()),
        EngineError::Validation(_) => api_error(StatusCode::BAD_REQUEST, error.to_string()),
        EngineError::Database(source) => {
            // Never expose raw SQL/driver details to clients; keep them in logs.
            eprintln!("database error: {source}");
            api_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "terjadi kesalahan pada server",
            )
        }
    }
}

/// Verify an HS256 JWT issued by the TypeScript auth service and return `sub`.
fn verify_jwt(token: &str, secret: &str) -> Option<Uuid> {
    let mut parts = token.split('.');
    let header_b64 = parts.next()?;
    let payload_b64 = parts.next()?;
    let sig_b64 = parts.next()?;
    if parts.next().is_some() {
        return None;
    }

    let engine = base64::engine::general_purpose::URL_SAFE_NO_PAD;
    let signature = engine.decode(sig_b64).ok()?;

    // Only HS256 is accepted; this also blocks `alg: none` confusion attempts.
    let header_bytes = engine.decode(header_b64).ok()?;
    let header: serde_json::Value = serde_json::from_slice(&header_bytes).ok()?;
    if header.get("alg").and_then(|v| v.as_str()) != Some("HS256") {
        return None;
    }

    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).ok()?;
    mac.update(header_b64.as_bytes());
    mac.update(b".");
    mac.update(payload_b64.as_bytes());
    mac.verify_slice(&signature).ok()?;

    let payload_bytes = engine.decode(payload_b64).ok()?;
    let payload: serde_json::Value = serde_json::from_slice(&payload_bytes).ok()?;
    if payload.get("iss").and_then(|v| v.as_str()) != Some("domain-api") {
        return None;
    }
    let now = chrono::Utc::now().timestamp();
    let exp = payload.get("exp").and_then(|v| v.as_i64())?;
    if exp <= now {
        return None;
    }
    if let Some(nbf) = payload.get("nbf").and_then(|v| v.as_i64())
        && nbf > now + 60
    {
        return None;
    }
    let sub = payload.get("sub")?.as_str()?;
    Uuid::parse_str(sub).ok()
}

/// Load the shared signing secret and fail closed when it is missing, or when
/// it is too short on Vercel production/preview deployments.
fn jwt_secret() -> Result<String, ApiError> {
    let secret = std::env::var("JWT_SECRET")
        .unwrap_or_default()
        .trim()
        .to_owned();
    let vercel_env = std::env::var("VERCEL_ENV")
        .unwrap_or_default()
        .trim()
        .to_lowercase();
    let strict = vercel_env == "production" || vercel_env == "preview";
    if secret.is_empty() || (strict && secret.len() < 32) {
        return Err(api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "authentication is not configured",
        ));
    }
    Ok(secret)
}

/// Resolve the authenticated user from a Bearer token issued by the
/// TypeScript auth service. The shared `JWT_SECRET` is mandatory: there is no
/// spoofable `?user=` fallback.
fn user_id(headers: &HeaderMap, _q: &UserQuery) -> Result<Uuid, ApiError> {
    let token = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| {
            v.strip_prefix("Bearer ")
                .or_else(|| v.strip_prefix("bearer "))
        })
        .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "authentication required"))?;

    let secret = jwt_secret()?;
    verify_jwt(token.trim(), &secret)
        .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "invalid or expired token"))
}

async fn health(State(_state): State<AppState>) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "service": "domain-backend",
        "version": env!("CARGO_PKG_VERSION"),
        "persistence": "postgresql",
    }))
}

#[derive(Debug, Deserialize)]
struct SelectTrackRequest {
    track: String,
}

async fn list_tracks(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.list_tracks(uid).await {
        Ok(items) => Ok(Json(serde_json::json!({ "tracks": items }))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_track(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.get_track(uid, &track).await {
        Ok(detail) => Ok(Json(
            serde_json::to_value(detail).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_topic(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path((track, topic)): Path<(String, String)>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.get_topic(uid, &track, &topic).await {
        Ok(detail) => Ok(Json(detail)),
        Err(e) => Err(engine_error(e)),
    }
}

#[derive(Debug, Deserialize)]
struct CodeAttemptRequest {
    code: String,
}

async fn submit_code_attempt(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path((track, topic)): Path<(String, String)>,
    Query(query): Query<UserQuery>,
    body: Result<Json<CodeAttemptRequest>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    let body = json_body(body)?;
    match state
        .engine
        .submit_code_attempt(uid, &track, &topic, &body.code)
        .await
    {
        Ok(outcome) => Ok(Json(
            serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn select_track(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
    body: Result<Json<SelectTrackRequest>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    let body = json_body(body)?;
    let _ = body.track;
    match state.engine.select_track(uid, &track).await {
        Ok(summary) => Ok(Json(
            serde_json::to_value(summary).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn cancel_track(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.cancel_track(uid, &track).await {
        Ok(summary) => Ok(Json(
            serde_json::to_value(summary).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn list_concepts(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.list_concepts(uid).await {
        Ok(items) => Ok(Json(serde_json::json!({ "concepts": items }))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_concept(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.get_concept(uid, &id).await {
        Ok(detail) => Ok(Json(
            serde_json::to_value(detail).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn introduce(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.introduce(uid, &id).await {
        Ok(detail) => Ok(Json(
            serde_json::to_value(detail).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

#[derive(Debug, Deserialize)]
struct AttemptRequest {
    answer: String,
}

async fn submit_attempt(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
    body: Result<Json<AttemptRequest>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    let body = json_body(body)?;
    match state.engine.submit_attempt(uid, &id, &body.answer).await {
        Ok(outcome) => Ok(Json(
            serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn set_goal(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
    body: Result<Json<GoalRequest>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    let body = json_body(body)?;
    match state.engine.set_goal(uid, &body.objective).await {
        Ok(outcome) => Ok(Json(
            serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn progress(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.progress_summary(uid).await {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(engine_error(e)),
    }
}

async fn due_reviews(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state
        .engine
        .due_reviews(uid, query.limit.unwrap_or(20))
        .await
    {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(engine_error(e)),
    }
}

async fn upcoming_reviews(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state
        .engine
        .upcoming_reviews(uid, query.days.unwrap_or(7), query.limit.unwrap_or(20))
        .await
    {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(engine_error(e)),
    }
}

async fn analytics(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.analytics(uid).await {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(engine_error(e)),
    }
}

async fn knowledge_graph(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    match state.engine.knowledge_graph(uid).await {
        Ok(graph) => Ok(Json(graph)),
        Err(e) => Err(engine_error(e)),
    }
}

async fn learning_path(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    let target = query
        .target
        .as_deref()
        .ok_or_else(|| api_error(StatusCode::BAD_REQUEST, "missing target concept"))?;
    match state.engine.learning_path(uid, target).await {
        Ok(path) => Ok(Json(path)),
        Err(e) => Err(engine_error(e)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SECRET: &str = "unit-test-secret-at-least-32-characters!";
    const USER: &str = "11111111-1111-4111-8111-111111111111";

    fn make_token_parts(
        secret: &str,
        alg: &str,
        issuer: Option<&str>,
        exp_offset: Option<i64>,
    ) -> String {
        let engine = base64::engine::general_purpose::URL_SAFE_NO_PAD;
        let header = engine.encode(serde_json::json!({ "alg": alg, "typ": "JWT" }).to_string());
        let mut claims = serde_json::json!({ "sub": USER });
        if let Some(issuer) = issuer {
            claims["iss"] = serde_json::Value::String(issuer.to_owned());
        }
        if let Some(offset) = exp_offset {
            claims["exp"] = serde_json::json!(chrono::Utc::now().timestamp() + offset);
        }
        let payload = engine.encode(claims.to_string());
        let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
            .expect("HMAC secret must be valid for SHA256");
        mac.update(header.as_bytes());
        mac.update(b".");
        mac.update(payload.as_bytes());
        let sig = engine.encode(mac.finalize().into_bytes());
        format!("{header}.{payload}.{sig}")
    }

    fn make_token(secret: &str, alg: &str, exp_offset: i64) -> String {
        make_token_parts(secret, alg, Some("domain-api"), Some(exp_offset))
    }

    #[test]
    fn accepts_typescript_compatible_hs256_token() {
        let token = make_token(SECRET, "HS256", 60);
        assert_eq!(
            verify_jwt(&token, SECRET),
            Some(Uuid::parse_str(USER).unwrap())
        );
    }

    #[test]
    fn rejects_wrong_secret_and_expired_token() {
        let token = make_token(SECRET, "HS256", 60);
        assert_eq!(verify_jwt(&token, "different-secret"), None);
        let expired = make_token(SECRET, "HS256", -1);
        assert_eq!(verify_jwt(&expired, SECRET), None);
    }

    #[test]
    fn rejects_alg_none_and_malformed_tokens() {
        assert_eq!(verify_jwt("not-a-jwt", SECRET), None);
        let header = base64::engine::general_purpose::URL_SAFE_NO_PAD
            .encode(serde_json::json!({ "alg": "none", "typ": "JWT" }).to_string());
        let payload = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(
            serde_json::json!({ "sub": USER, "exp": chrono::Utc::now().timestamp() + 60 })
                .to_string(),
        );
        assert_eq!(verify_jwt(&format!("{header}.{payload}."), SECRET), None);
        let extra = format!("{}.{}.{}.extra", header, payload, "sig");
        assert_eq!(verify_jwt(&extra, SECRET), None);
    }

    #[test]
    fn rejects_tokens_without_expiry_or_with_foreign_issuer() {
        let no_exp = make_token_parts(SECRET, "HS256", Some("domain-api"), None);
        assert_eq!(verify_jwt(&no_exp, SECRET), None);
        let foreign = make_token_parts(SECRET, "HS256", Some("someone-else"), Some(60));
        assert_eq!(verify_jwt(&foreign, SECRET), None);
        let missing_iss = make_token_parts(SECRET, "HS256", None, Some(60));
        assert_eq!(verify_jwt(&missing_iss, SECRET), None);
    }
}
