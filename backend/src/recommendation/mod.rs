//! Information-first recommendation engine.
//!
//! A pure, deterministic, independently testable component. The main
//! application owns HTTP/storage/users; this module only turns posts +
//! a reader profile into a ranked, explained feed. See `engine.rs` for
//! the scoring rules and `demo.rs` for the evaluation scenarios.
//!
//! Philosophy: useful information > meaningful learning > healthy
//! discovery > engagement metrics. Popularity is never used as proof
//! of quality, and explanations describe evidence signals — never a
//! claim that the engine has verified truth.

pub mod config;
pub mod demo;
pub mod engine;
pub mod error;
pub mod evaluation;
pub mod model;

pub use config::RankingConfig;
pub use engine::{RankedBook, RankedPost, RecommendationEngine};
pub use error::RecoError;
