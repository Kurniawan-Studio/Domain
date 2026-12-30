use domain_backend::{AppState, app};
use tower::ServiceBuilder;
use vercel_runtime::{Error, axum::VercelLayer};

#[tokio::main]
async fn main() -> Result<(), Error> {
    let state = AppState::from_env().await?;
    let service = ServiceBuilder::new()
        .layer(VercelLayer::new())
        .service(app::learning_router(state));

    vercel_runtime::run(service).await
}
