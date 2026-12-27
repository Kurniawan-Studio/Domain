pub mod app;
pub mod catalog;
pub mod config;
pub mod domain;
pub mod learning;
pub mod security;

#[derive(Clone)]
pub struct AppState {
    pub engine: learning::LearningEngine,
}

impl AppState {
    pub fn from_env() -> Self {
        Self {
            engine: learning::LearningEngine::from_env(),
        }
    }
}
