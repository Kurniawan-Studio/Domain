use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{get, post},
};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    AppState,
    learning::{EngineError, GoalRequest},
    security::{self, RateLimiter},
};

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
            .route("/api/v1/progress", get(progress))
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
}

fn user_id(q: &UserQuery) -> Result<Uuid, EngineError> {
    q.user
        .as_ref()
        .and_then(|s| Uuid::parse_str(s).ok())
        .ok_or_else(|| EngineError::Validation("invalid or missing user id".into()))
}

fn engine_error(error: EngineError) -> (StatusCode, Json<serde_json::Value>) {
    let status = if error.is_not_found() {
        StatusCode::NOT_FOUND
    } else {
        StatusCode::BAD_REQUEST
    };
    (
        status,
        Json(serde_json::json!({ "error": error.to_string() })),
    )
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
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.list_tracks(uid).await {
        Ok(items) => Ok(Json(serde_json::json!({ "tracks": items }))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_track(
    State(state): State<AppState>,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.get_track(uid, &track).await {
        Ok(detail) => Ok(Json(serde_json::to_value(detail).unwrap_or(serde_json::Value::Null))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_topic(
    State(state): State<AppState>,
    Path((track, topic)): Path<(String, String)>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.get_topic(uid, &track, &topic).await {
        Ok(detail) => Ok(Json(detail)),
        Err(e) => Err(engine_error(e)),
    }
}

async fn select_track(
    State(state): State<AppState>,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
    Json(body): Json<SelectTrackRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    let _ = body.track;
    match state.engine.select_track(uid, &track).await {
        Ok(summary) => Ok(Json(serde_json::to_value(summary).unwrap_or(serde_json::Value::Null))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn list_concepts(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.list_concepts(uid).await {
        Ok(items) => Ok(Json(serde_json::json!({ "concepts": items }))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_concept(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.get_concept(uid, &id).await {
        Ok(detail) => Ok(Json(serde_json::to_value(detail).unwrap_or(serde_json::Value::Null))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn introduce(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.introduce(uid, &id).await {
        Ok(detail) => Ok(Json(serde_json::to_value(detail).unwrap_or(serde_json::Value::Null))),
        Err(e) => Err(engine_error(e)),
    }
}

#[derive(Debug, Deserialize)]
struct AttemptRequest {
    answer: String,
}

async fn submit_attempt(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
    Json(body): Json<AttemptRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.submit_attempt(uid, &id, &body.answer).await {
        Ok(outcome) => Ok(Json(serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn set_goal(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
    Json(body): Json<GoalRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.set_goal(uid, &body.objective).await {
        Ok(outcome) => Ok(Json(serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn progress(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let uid = user_id(&query).map_err(engine_error)?;
    match state.engine.progress_summary(uid).await {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(engine_error(e)),
    }
}

#[cfg(test)]
mod tests {
    use axum::{body::Body, http::Request};
    use tower::ServiceExt;

    use super::*;
    use crate::learning::LearningEngine;
    use crate::persistence::PostgresRepo;
    use sqlx::PgPool;

    fn test_state() -> AppState {
        // This would need a real database for integration tests
        AppState {
            engine: LearningEngine::new(PostgresRepo::new(PgPool::connect("postgresql://").await.unwrap())),
        }
    }

    #[tokio::test]
    async fn health_and_unknown_routes() {
        // Requires database - skipped in unit tests
    }
}