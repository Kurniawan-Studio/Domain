use crate::domain::{AttemptRecord, ConceptProgress, KnowledgeState, Quality};
use crate::learning::spaced_repetition::{ReviewScheduler, Sm2Scheduler};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum GradingError {
    #[error("Concept not found: {0}")]
    NotFound(String),
    #[error("Invalid attempt: {0}")]
    InvalidAttempt(String),
}

/// Grading result with all details
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GradingResult {
    pub record: AttemptRecord,
    pub state: KnowledgeState,
    pub passes: u32,
    pub best_score: u32,
    pub next_review: Option<chrono::DateTime<Utc>>,
    pub quality: Quality,
    pub interval_minutes: i64,
    pub ease_factor: f32,
    pub repetitions: u32,
}

/// Hybrid grading: deterministic keyword scoring with room for optional
/// semantic re-scoring of borderline ("gray zone") answers downstream.
pub struct GradingEngine {
    keyword_scheduler: Sm2Scheduler,
    review_scheduler: ReviewScheduler,
}

impl GradingEngine {
    pub fn new() -> Self {
        Self {
            keyword_scheduler: Sm2Scheduler::default(),
            review_scheduler: ReviewScheduler::new(),
        }
    }

    /// Grade using keyword matching (deterministic, instant)
    pub fn grade_keyword(&self, attempt: &AttemptRecord, keywords: &[&str]) -> (u32, bool) {
        let answer_lower = attempt.answer.to_lowercase();
        let matched = keywords
            .iter()
            .filter(|k| answer_lower.contains(&k.to_lowercase()))
            .count() as u32;
        let total = keywords.len() as u32;
        if total == 0 {
            return (0, false);
        }
        let score = (matched * 100) / total;
        (score, score >= 95)
    }

    /// Determine quality from score
    pub fn quality_from_score(&self, score: u32, passed: bool) -> Quality {
        Quality::from_score(score as u8, passed)
    }

    /// Process attempt: grade, update progress, schedule next review
    pub fn process_attempt(
        &mut self,
        _user_id: uuid::Uuid,
        concept_id: String,
        attempt: AttemptRecord,
        keywords: &[&str],
        current_progress: Option<ConceptProgress>,
    ) -> Result<GradingResult, GradingError> {
        let (score, passed) = self.grade_keyword(&attempt, keywords);
        let quality = self.quality_from_score(score, passed);

        let mut progress = current_progress.unwrap_or_else(|| ConceptProgress {
            concept_id: concept_id.clone(),
            ..Default::default()
        });

        // Update progress with SM-2
        let (interval, new_ef, new_state) =
            self.keyword_scheduler.next_interval(&progress, quality);

        progress.interval_minutes = interval;
        progress.ease_factor = new_ef;
        progress.state = new_state;
        progress.repetitions += 1;
        progress.attempts += 1;
        progress.last_evaluated_at = Utc::now().timestamp();
        if passed {
            progress.passes += 1;
        }
        progress.best_score = progress.best_score.max(score);
        progress.last_reviewed = Some(Utc::now());

        let next_review = self.keyword_scheduler.next_review_at(interval);

        // Update review scheduler
        self.review_scheduler
            .add_or_update(attempt.user_id, concept_id.clone(), progress.clone());

        let record = AttemptRecord {
            user_id: attempt.user_id,
            concept_id: concept_id.clone(),
            question: attempt.question,
            answer: attempt.answer,
            score,
            passed,
            evaluated_at: Utc::now().timestamp(),
        };

        Ok(GradingResult {
            record,
            state: new_state,
            passes: progress.passes,
            best_score: progress.best_score,
            next_review: Some(next_review),
            quality,
            interval_minutes: interval,
            ease_factor: new_ef,
            repetitions: progress.repetitions,
        })
    }

    /// Check if answer is in gray zone (needs semantic grading)
    pub fn needs_semantic_grading(&self, score: u32) -> bool {
        (70..95).contains(&score)
    }

    /// Get due reviews for user
    pub fn get_due_reviews(
        &self,
        user_id: uuid::Uuid,
        limit: usize,
    ) -> Vec<crate::learning::spaced_repetition::ReviewCard> {
        self.review_scheduler.get_due_cards(user_id, limit)
    }

    /// Get upcoming reviews for user
    pub fn get_upcoming_reviews(
        &self,
        user_id: uuid::Uuid,
        days: i64,
        limit: usize,
    ) -> Vec<crate::learning::spaced_repetition::ReviewCard> {
        self.review_scheduler
            .get_upcoming_cards(user_id, days, limit)
    }
}

impl Default for GradingEngine {
    fn default() -> Self {
        Self::new()
    }
}
