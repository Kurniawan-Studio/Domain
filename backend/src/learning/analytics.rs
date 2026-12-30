use crate::domain::{AttemptRecord, Concept, ConceptProgress};
use crate::persistence::ConceptProgressRow;
use chrono::{DateTime, Datelike, Utc};
use serde::Serialize;
use std::collections::{BTreeMap, HashMap};

#[derive(Debug, Clone, Serialize)]
pub struct WeakConcept {
    pub concept_id: String,
    pub title: String,
    pub state: String,
    pub attempts: u32,
    pub passes: u32,
    pub best_score: u32,
    pub pass_rate: f32,
}

#[derive(Debug, Clone, Serialize)]
pub struct DayActivity {
    pub date: String,
    pub attempts: u32,
    pub passed: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalyticsSummary {
    pub total_concepts: usize,
    pub mastered: usize,
    pub mastery_rate: f32,
    pub attempts: u32,
    pub passes: u32,
    pub pass_rate: f32,
    pub average_score: f32,
    pub due_reviews: usize,
    pub streak_days: u32,
    pub weak_concepts: Vec<WeakConcept>,
    pub activity: Vec<DayActivity>,
}

pub fn build(
    concepts: &[Concept],
    progress_rows: &[ConceptProgressRow],
    attempts: &[AttemptRecord],
) -> AnalyticsSummary {
    let now = Utc::now();
    let progress: HashMap<&str, &ConceptProgressRow> = progress_rows
        .iter()
        .map(|row| (row.concept_id.as_str(), row))
        .collect();

    let mastered = concepts
        .iter()
        .filter(|c| {
            progress
                .get(c.id)
                .map(|p| p.state == "mastered")
                .unwrap_or(false)
        })
        .count();

    let total_attempts = attempts.len() as u32;
    let total_passes = attempts.iter().filter(|a| a.passed).count() as u32;
    let average_score = if attempts.is_empty() {
        0.0
    } else {
        attempts.iter().map(|a| a.score as f32).sum::<f32>() / attempts.len() as f32
    };

    let due_reviews = progress_rows
        .iter()
        .filter(|p| p.state != "not_started" && is_due(p, now))
        .count();

    let mut weak: Vec<WeakConcept> = concepts
        .iter()
        .filter_map(|concept| {
            let p = progress.get(concept.id)?;
            if p.attempts == 0 || p.state == "mastered" {
                return None;
            }
            let pass_rate = p.passes as f32 / p.attempts as f32;
            Some(WeakConcept {
                concept_id: concept.id.to_string(),
                title: concept.title.to_string(),
                state: p.state.clone(),
                attempts: p.attempts as u32,
                passes: p.passes as u32,
                best_score: p.best_score as u32,
                pass_rate,
            })
        })
        .collect();
    weak.sort_by(|a, b| {
        a.pass_rate
            .total_cmp(&b.pass_rate)
            .then(a.best_score.cmp(&b.best_score))
    });
    weak.truncate(5);

    // Daily activity over the last 14 days.
    let mut by_day: BTreeMap<String, (u32, u32)> = BTreeMap::new();
    for offset in (0..14).rev() {
        let day = (now - chrono::Duration::days(offset))
            .format("%Y-%m-%d")
            .to_string();
        by_day.insert(day, (0, 0));
    }
    for attempt in attempts {
        if let Some(dt) = DateTime::<Utc>::from_timestamp(attempt.evaluated_at, 0) {
            let key = dt.format("%Y-%m-%d").to_string();
            if let Some(entry) = by_day.get_mut(&key) {
                entry.0 += 1;
                if attempt.passed {
                    entry.1 += 1;
                }
            }
        }
    }
    let activity = by_day
        .into_iter()
        .map(|(date, (attempts, passed))| DayActivity {
            date,
            attempts,
            passed,
        })
        .collect();

    // Consecutive days with at least one attempt.
    let attempted_days: std::collections::HashSet<String> = attempts
        .iter()
        .filter_map(|a| DateTime::<Utc>::from_timestamp(a.evaluated_at, 0))
        .map(|dt| dt.format("%Y-%m-%d").to_string())
        .collect();
    let mut streak_days = 0;
    let mut cursor = now;
    while attempted_days.contains(&cursor.format("%Y-%m-%d").to_string()) {
        streak_days += 1;
        cursor -= chrono::Duration::days(1);
    }
    let _ = now.year();

    AnalyticsSummary {
        total_concepts: concepts.len(),
        mastered,
        mastery_rate: if concepts.is_empty() {
            0.0
        } else {
            mastered as f32 / concepts.len() as f32
        },
        attempts: total_attempts,
        passes: total_passes,
        pass_rate: if total_attempts == 0 {
            0.0
        } else {
            total_passes as f32 / total_attempts as f32
        },
        average_score,
        due_reviews,
        streak_days,
        weak_concepts: weak,
        activity,
    }
}

pub fn is_due(row: &ConceptProgressRow, now: DateTime<Utc>) -> bool {
    match row.last_reviewed {
        Some(last) => {
            let interval = row.interval_minutes.max(10);
            last + chrono::Duration::minutes(interval) <= now
        }
        None => row.state == "practicing" || row.state == "needs_review",
    }
}

#[allow(dead_code)]
pub fn progress_map(rows: &[ConceptProgressRow]) -> HashMap<String, ConceptProgress> {
    rows.iter()
        .map(|row| {
            let state = match row.state.as_str() {
                "introduced" => crate::domain::KnowledgeState::Introduced,
                "practicing" => crate::domain::KnowledgeState::Practicing,
                "tentative" => crate::domain::KnowledgeState::Tentative,
                "mastered" => crate::domain::KnowledgeState::Mastered,
                "needs_review" => crate::domain::KnowledgeState::NeedsReview,
                _ => crate::domain::KnowledgeState::NotStarted,
            };
            (
                row.concept_id.clone(),
                ConceptProgress {
                    concept_id: row.concept_id.clone(),
                    state,
                    attempts: row.attempts as u32,
                    passes: row.passes as u32,
                    best_score: row.best_score as u32,
                    last_evaluated_at: row.last_evaluated_at.map(|dt| dt.timestamp()).unwrap_or(0),
                    interval_minutes: row.interval_minutes,
                    ease_factor: row.ease_factor,
                    repetitions: row.repetitions as u32,
                    last_reviewed: row.last_reviewed,
                },
            )
        })
        .collect()
}
