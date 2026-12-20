pub mod app;
pub mod config;
pub mod database;
pub mod models;
pub mod recommendation;
pub mod security;

use config::AppConfig;
use database::Database;

#[derive(Clone)]
pub struct AppState {
    pub database: Database,
    pub ai_configured: bool,
}

impl AppState {
    pub fn from_env() -> Self {
        let config = AppConfig::from_env();

        Self {
            database: Database::from_database_url(config.database_url.as_deref()),
            ai_configured: config.ai_configured(),
        }
    }
}
