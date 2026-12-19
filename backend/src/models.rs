use serde::Serialize;

use crate::database::DatabaseHealth;

#[derive(Debug, Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub service: &'static str,
    pub version: &'static str,
    pub database: DatabaseHealth,
    pub ai_configured: bool,
}

#[derive(Debug, Serialize)]
pub struct PublicConfigResponse {
    pub database_configured: bool,
    pub ai_configured: bool,
    pub features: Vec<&'static str>,
}
