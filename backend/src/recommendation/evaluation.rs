//! Evaluation metrics over a ranked feed.
//!
//! These numbers exist so a future algorithm change can be compared
//! against this baseline instead of argued about by taste: relevance
//! of what was shown, topic diversity, freshness, how much of the
//! shown content carries verifiable sources, and author repetition.

use std::collections::{BTreeMap, BTreeSet};

use serde::Serialize;

use super::engine::RankedPost;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct FeedMetrics {
    pub item_count: usize,
    /// Mean relevance signal of shown items (`0.0..=1.0`).
    pub avg_relevance: f64,
    /// Mean quality signal of shown items.
    pub avg_quality: f64,
    /// Mean freshness signal of shown items.
    pub avg_freshness: f64,
    /// Share of items carrying at least one verifiable source.
    pub source_coverage: f64,
    /// Unique topics / total topic slots. 1.0 = no topic repeats.
    pub topic_diversity: f64,
    /// Share occupied by the single most-repeated author.
    pub top_author_share: f64,
    pub unique_authors: usize,
    pub unique_topics: usize,
}

pub fn evaluate(ranked: &[RankedPost]) -> FeedMetrics {
    if ranked.is_empty() {
        return FeedMetrics {
            item_count: 0,
            avg_relevance: 0.0,
            avg_quality: 0.0,
            avg_freshness: 0.0,
            source_coverage: 0.0,
            topic_diversity: 0.0,
            top_author_share: 0.0,
            unique_authors: 0,
            unique_topics: 0,
        };
    }
    let n = ranked.len() as f64;
    let avg = |pick: fn(&RankedPost) -> f64| ranked.iter().map(pick).sum::<f64>() / n;

    let with_sources = ranked.iter().filter(|r| !r.post.sources.is_empty()).count() as f64;
    let mut topic_counts: BTreeMap<&str, usize> = BTreeMap::new();
    let mut author_counts: BTreeMap<&str, usize> = BTreeMap::new();
    let mut topic_slots = 0usize;
    for r in ranked {
        topic_slots += r.post.topics.len();
        for t in &r.post.topics {
            *topic_counts.entry(t.as_str()).or_insert(0) += 1;
        }
        *author_counts.entry(r.post.author.id.as_str()).or_insert(0) += 1;
    }
    let unique_topics: BTreeSet<&str> = topic_counts.keys().copied().collect();

    FeedMetrics {
        item_count: ranked.len(),
        avg_relevance: avg(|r| r.signals.relevance),
        avg_quality: avg(|r| r.signals.quality),
        avg_freshness: avg(|r| r.signals.freshness),
        source_coverage: with_sources / n,
        topic_diversity: if topic_slots == 0 {
            0.0
        } else {
            unique_topics.len() as f64 / topic_slots as f64
        },
        top_author_share: author_counts.values().max().copied().unwrap_or(0) as f64 / n,
        unique_authors: author_counts.len(),
        unique_topics: unique_topics.len(),
    }
}
