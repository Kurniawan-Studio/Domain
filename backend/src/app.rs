use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
};
use base64::Engine as _;
use hmac::{Hmac, Mac};
use serde::Deserialize;
use sha2::Sha256;
use uuid::Uuid;

use crate::{
    AppState,
    learning::{EngineError, GoalRequest},
    security::{self, RateLimiter},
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
        .route("/api/v1/concepts", get(list_concepts))
        .route("/api/v1/concepts/{id}", get(get_concept))
        .route("/api/v1/concepts/{id}/introduce", post(introduce))
        .route("/api/v1/concepts/{id}/attempts", post(submit_attempt))
        .route("/api/v1/goal", post(set_goal))
        .route("/api/v1/tracks/{track}/select", post(select_track))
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
            .route("/api/v1/concepts", get(list_concepts))
            .route("/api/v1/concepts/{id}", get(get_concept))
            .route("/api/v1/concepts/{id}/introduce", post(introduce))
            .route("/api/v1/concepts/{id}/attempts", post(submit_attempt))
            .route("/api/v1/goal", post(set_goal))
            .route("/api/v1/tracks/{track}/select", post(select_track))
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
    security::apply_security_layers(
        Router::new()
            .route("/api/v1/health", get(health))
            .with_state(state),
        RateLimiter::from_env(),
    )
}

#[derive(Debug, Deserialize)]
struct UserQuery {
    #[serde(default)]
    user: Option<String>,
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

fn engine_error(error: EngineError) -> ApiError {
    let status = if error.is_not_found() {
        StatusCode::NOT_FOUND
    } else {
        StatusCode::BAD_REQUEST
    };
    api_error(status, error.to_string())
}

/// Verify an HS256 JWT issued by the Laravel auth service and return `sub`.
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

    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).ok()?;
    mac.update(header_b64.as_bytes());
    mac.update(b".");
    mac.update(payload_b64.as_bytes());
    mac.verify_slice(&signature).ok()?;

    let payload_bytes = engine.decode(payload_b64).ok()?;
    let payload: serde_json::Value = serde_json::from_slice(&payload_bytes).ok()?;
    let now = chrono::Utc::now().timestamp();
    if let Some(exp) = payload.get("exp").and_then(|v| v.as_i64())
        && exp <= now
    {
        return None;
    }
    let sub = payload.get("sub")?.as_str()?;
    Uuid::parse_str(sub).ok()
}

/// Resolve the authenticated user from a Bearer token (Laravel JWT).
/// In development / deployments without JWT_SECRET configured, the `user`
/// query parameter remains supported as a fallback.
fn user_id(headers: &HeaderMap, q: &UserQuery) -> Result<Uuid, ApiError> {
    let bearer = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| {
            v.strip_prefix("Bearer ")
                .or_else(|| v.strip_prefix("bearer "))
        });

    let secret = std::env::var("JWT_SECRET").unwrap_or_default();
    if !secret.is_empty()
        && let Some(token) = bearer
    {
        return verify_jwt(token.trim(), &secret)
            .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "invalid or expired token"));
    }

    q.user
        .as_ref()
        .and_then(|s| Uuid::parse_str(s).ok())
        .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "authentication required"))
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

async fn select_track(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
    Json(body): Json<SelectTrackRequest>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
    let _ = body.track;
    match state.engine.select_track(uid, &track).await {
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
    Json(body): Json<AttemptRequest>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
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
    Json(body): Json<GoalRequest>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let uid = user_id(&headers, &query)?;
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
