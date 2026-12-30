pub mod app;
pub mod catalog;
pub mod config;
pub mod domain;
pub mod learning;
pub mod persistence;
pub mod security;

use sqlx::PgPool;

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

        let pool = PgPool::connect(&database_url).await?;
        let repo = persistence::PostgresRepo::new(pool.clone());

        // Run migrations
        repo.migrate().await?;

        Ok(Self {
            engine: learning::LearningEngine::new(repo.clone()),
            repo,
        })
    }
}
