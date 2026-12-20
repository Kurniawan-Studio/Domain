use serde::Serialize;

use crate::{
    database::DatabaseHealth,
    recommendation::{RankedBook, RankedPost, evaluation::FeedMetrics},
};

#[derive(Debug, Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub service: &'static str,
    pub version: &'static str,
    pub database: DatabaseHealth,
    pub ai_configured: bool,
}

#[derive(Debug, Serialize)]
pub struct FeedResponse {
    pub engine: &'static str,
    pub cold_start: bool,
    pub items: Vec<RankedPost>,
    pub metrics: FeedMetrics,
}

#[derive(Debug, Serialize)]
pub struct BooksResponse {
    pub engine: &'static str,
    pub cold_start: bool,
    pub items: Vec<RankedBook>,
}

#[derive(Debug, Serialize)]
pub struct PublicConfigResponse {
    pub database_configured: bool,
    pub ai_configured: bool,
    pub features: Vec<&'static str>,
}
