use axum::{Json, Router, extract::State, http::StatusCode, routing::get};

use crate::{
    AppState,
    models::{HealthResponse, PublicConfigResponse},
};

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/config", get(public_config))
        .with_state(state)
}

pub fn health_router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/api/health", get(health))
        .with_state(state)
}

pub fn config_router(state: AppState) -> Router {
    Router::new()
        .route("/config", get(public_config))
        .route("/api/config", get(public_config))
        .with_state(state)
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
    use axum::{body::Body, http::Request};
    use tower::ServiceExt;

    use super::*;
    use crate::database::Database;

    #[tokio::test]
    async fn health_is_available_without_a_database() {
        let state = AppState {
            database: Database::from_database_url(None),
            ai_configured: false,
        };
        let response = router(state)
            .oneshot(Request::get("/api/health").body(Body::empty()).unwrap())
            .await
            .unwrap();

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
        let response = router(state)
            .oneshot(Request::get("/api/config").body(Body::empty()).unwrap())
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let value: serde_json::Value = serde_json::from_slice(&body).unwrap();

        assert_eq!(value["ai_configured"], true);
        assert!(value.get("ai_api_key").is_none());
        assert!(value.get("database_url").is_none());
    }
}
