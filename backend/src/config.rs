pub struct AppConfig {
    pub database_url: Option<String>,
    ai_api_key: Option<String>,
    ai_base_url: Option<String>,
}

impl AppConfig {
    pub fn from_env() -> Self {
        Self {
            database_url: non_empty_env("DATABASE_URL"),
            ai_api_key: non_empty_env("AI_API_KEY"),
            ai_base_url: non_empty_env("AI_BASE_URL"),
        }
    }

    pub fn ai_configured(&self) -> bool {
        self.ai_api_key.is_some() && self.ai_base_url.is_some()
    }
}

fn non_empty_env(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}
