use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{get, post},
};
use serde::Deserialize;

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

fn user_of(q: &UserQuery) -> String {
    q.user.clone().unwrap_or_default()
}

fn engine_error(error: EngineError) -> (StatusCode, Json<serde_json::Value>) {
    let status = if error.is_not_found() {
        StatusCode::NOT_FOUND
    } else {
        StatusCode::BAD_REQUEST
    };
    (
        status,
        Json(serde_json::json!({ "error": error.message() })),
    )
}

async fn health(State(_state): State<AppState>) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "service": "domain-backend",
        "version": env!("CARGO_PKG_VERSION"),
        "persistence": if crate::config::AppConfig::from_env().database_url.is_some() {
            "configured_not_wired"
        } else {
            "in_memory"
        },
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
    match state.engine.list_tracks(&user_of(&query)) {
        Ok(items) => Ok(Json(serde_json::json!({ "tracks": items }))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_track(
    State(state): State<AppState>,
    Path(track): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.get_track(&user_of(&query), &track) {
        Ok(detail) => Ok(Json(
            serde_json::to_value(detail).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_topic(
    State(state): State<AppState>,
    Path((track, topic)): Path<(String, String)>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.get_topic(&user_of(&query), &track, &topic) {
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
    let _ = body.track;
    match state.engine.select_track(&user_of(&query), &track) {
        Ok(summary) => Ok(Json(
            serde_json::to_value(summary).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn list_concepts(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.list_concepts(&user_of(&query)) {
        Ok(items) => Ok(Json(serde_json::json!({ "concepts": items }))),
        Err(e) => Err(engine_error(e)),
    }
}

async fn get_concept(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.get_concept(&user_of(&query), &id) {
        Ok(detail) => Ok(Json(
            serde_json::to_value(detail).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn introduce(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.introduce(&user_of(&query), &id) {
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
    Path(id): Path<String>,
    Query(query): Query<UserQuery>,
    Json(body): Json<AttemptRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state
        .engine
        .submit_attempt(&user_of(&query), &id, &body.answer)
    {
        Ok(outcome) => Ok(Json(
            serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn set_goal(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
    Json(body): Json<GoalRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.set_goal(&user_of(&query), &body.objective) {
        Ok(outcome) => Ok(Json(
            serde_json::to_value(outcome).unwrap_or(serde_json::Value::Null),
        )),
        Err(e) => Err(engine_error(e)),
    }
}

async fn progress(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    match state.engine.progress_summary(&user_of(&query)) {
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

    fn test_state() -> AppState {
        AppState {
            engine: LearningEngine::new(),
        }
    }

    async fn call(
        app: &Router,
        method: &str,
        uri: &str,
        body: Option<&str>,
    ) -> axum::response::Response {
        let mut req = Request::builder().method(method).uri(uri);
        if body.is_some() {
            req = req.header("content-type", "application/json");
        }
        app.clone()
            .oneshot(
                req.body(Body::from(body.unwrap_or("").to_string()))
                    .unwrap(),
            )
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn health_and_unknown_routes() {
        let app = router(test_state());
        let health = call(&app, "GET", "/api/v1/health", None).await;
        assert_eq!(health.status(), StatusCode::OK);
        let missing = call(&app, "GET", "/api/v1/secret", None).await;
        assert_eq!(missing.status(), StatusCode::NOT_FOUND);
        let default_src = missing
            .headers()
            .get("content-security-policy")
            .map(|v| v.to_str().unwrap())
            .unwrap_or("");
        assert!(default_src.contains("default-src 'none'"));
    }

    #[tokio::test]
    async fn learning_flow_end_to_end() {
        let app = router(test_state());

        let list = call(&app, "GET", "/api/v1/concepts?user=u1", None).await;
        assert_eq!(list.status(), StatusCode::OK);

        let goal = call(
            &app,
            "POST",
            "/api/v1/goal?user=u1",
            Some(r#"{"objective":"kerja jadi web developer"}"#),
        )
        .await;
        assert_eq!(goal.status(), StatusCode::OK);

        let attempt = call(
            &app,
            "POST",
            "/api/v1/concepts/internet-http/attempts?user=u1",
            Some(r#"{"answer":"DNS meneruskan browser ke server, lalu request HTTP dan response, HTTPS lebih aman."}"#),
        )
        .await;
        assert_eq!(attempt.status(), StatusCode::OK);
        let bytes = axum::body::to_bytes(attempt.into_body(), usize::MAX)
            .await
            .unwrap();
        let value: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(value["state"], "tentative");
        assert_eq!(value["record"]["passed"], true);

        let missing = call(
            &app,
            "POST",
            "/api/v1/concepts/tidak-ada/attempts?user=u1",
            Some(r#"{"answer":"x"}"#),
        )
        .await;
        assert_eq!(missing.status(), StatusCode::NOT_FOUND);

        let empty = call(
            &app,
            "POST",
            "/api/v1/concepts/internet-http/attempts?user=u1",
            Some(r#"{"answer":"  "}"#),
        )
        .await;
        assert_eq!(empty.status(), StatusCode::BAD_REQUEST);

        // Tracks: select frontend, locked topic 404s, ready topic opens.
        let tracks = call(&app, "GET", "/api/v1/tracks?user=u1", None).await;
        assert_eq!(tracks.status(), StatusCode::OK);

        let select = call(
            &app,
            "POST",
            "/api/v1/tracks/frontend/select?user=u1",
            Some(r#"{"track":"frontend"}"#),
        )
        .await;
        assert_eq!(select.status(), StatusCode::OK);

        let locked = call(
            &app,
            "GET",
            "/api/v1/tracks/frontend/topics/fe-perf-vitals?user=u1",
            None,
        )
        .await;
        assert_eq!(locked.status(), StatusCode::NOT_FOUND);

        let open = call(
            &app,
            "GET",
            "/api/v1/tracks/frontend/topics/fe-core-browser?user=u1",
            None,
        )
        .await;
        assert_eq!(open.status(), StatusCode::OK);

        let progress = call(&app, "GET", "/api/v1/progress?user=u1", None).await;
        assert_eq!(progress.status(), StatusCode::OK);
        let bytes = axum::body::to_bytes(progress.into_body(), usize::MAX)
            .await
            .unwrap();
        let value: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(value["attempts"], 1);
    }
}
