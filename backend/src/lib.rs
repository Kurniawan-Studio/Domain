pub mod app;
pub mod catalog;
pub mod config;
pub mod domain;
pub mod exercises;
pub mod learning;
pub mod persistence;
pub mod recall;
pub mod security;

use sqlx::pool::PoolOptions;

#[derive(Clone)]
pub struct AppState {
    pub engine: learning::LearningEngine,
    pub repo: persistence::PostgresRepo,
}

impl AppState {
    pub async fn from_env() -> Result<Self, sqlx::Error> {
        let database_url = std::env::var("DATABASE_URL").unwrap_or_else(|_| {
            "postgresql://domain:domain@localhost:5432/domain?sslmode=disable".to_string()
        });

        // Serverless-friendly pool: small pool, fast timeouts
        let pool = PoolOptions::new()
            .max_connections(1)
            .acquire_timeout(std::time::Duration::from_secs(10))
            .idle_timeout(std::time::Duration::from_secs(10))
            .connect(&database_url)
            .await?;
        let repo = persistence::PostgresRepo::new(pool.clone());

        // Skip migrations on serverless (run manually via Neon SQL Editor)
        // repo.migrate().await?;

        Ok(Self {
            engine: learning::LearningEngine::new(repo.clone()),
            repo,
        })
    }
}
