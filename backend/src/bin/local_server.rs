use std::net::SocketAddr;

use ai_code_editor_backend::{AppState, app};
use tokio::net::TcpListener;
use tower_http::trace::TraceLayer;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let state = AppState::from_env();
    let application = app::router(state).layer(TraceLayer::new_for_http());
    let address = SocketAddr::from(([127, 0, 0, 1], 8787));
    let listener = TcpListener::bind(address).await?;

    tracing::info!(%address, "AI Code Editor backend listening");
    axum::serve(listener, application).await?;

    Ok(())
}
