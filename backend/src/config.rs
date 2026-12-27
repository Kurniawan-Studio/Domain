/// Environment configuration. Secrets are read here only and never exposed.
/// Database persistence is intentionally not wired yet (see ADR-0003 in
/// docs/adr/): the Phase 3 vertical slice runs on the in-memory repository.
#[derive(Debug, Clone)]
pub struct AppConfig {
    pub database_url: Option<String>,
    pub ai_configured: bool,
}

impl AppConfig {
    pub fn from_env() -> Self {
        load_dotenv();

        Self {
            database_url: nonempty("DATABASE_URL"),
            ai_configured: nonempty("AI_API_KEY").is_some() && nonempty("AI_BASE_URL").is_some(),
        }
    }
}

fn nonempty(key: &str) -> Option<String> {
    std::env::var(key).ok().filter(|v| !v.trim().is_empty())
}

fn load_dotenv() {
    let _ = dotenvy::dotenv();
}
