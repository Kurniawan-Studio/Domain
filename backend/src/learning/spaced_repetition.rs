use crate::domain::{ConceptProgress, KnowledgeState, Quality};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

/// SM-2 Algorithm Implementation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Sm2Scheduler {
    /// Base intervals in minutes: 10m, 1h, 6h, 1d, 3d, 7d, 14d, 30d, 90d, 180d, 365d
    pub base_intervals: Vec<i64>,
    /// Default ease factor
    pub default_ease_factor: f32,
    /// Minimum ease factor
    pub min_ease_factor: f32,
    /// Maximum interval in days
    pub max_interval_days: i64,
    /// Minimum interval in minutes
    pub min_interval_minutes: i64,
}

impl Default for Sm2Scheduler {
    fn default() -> Self {
        Self {
            base_intervals: vec![
                10, 60, 360, 1440, 4320, 10080, 20160, 43200, 129600, 259200, 525600,
            ],
            default_ease_factor: 2.5,
            min_ease_factor: 1.3,
            max_interval_days: 365,
            min_interval_minutes: 10,
        }
    }
}

impl Sm2Scheduler {
    /// Calculate next review interval based on SM-2 algorithm.
    /// Returns `(interval_minutes, ease_factor, next_state)`.
    pub fn next_interval(
        &self,
        progress: &ConceptProgress,
        quality: Quality,
    ) -> (i64, f32, KnowledgeState) {
        let ease_factor = progress.ease_factor.max(self.min_ease_factor);
        let previous_interval = progress.interval_minutes.max(0);
        let repetitions = progress.repetitions;
        let next_rep = repetitions.saturating_add(1);

        let (mut interval_minutes, state) = match quality {
            Quality::Again => (self.min_interval_minutes, KnowledgeState::Practicing),
            Quality::Hard => {
                let interval = if repetitions == 0 {
                    self.min_interval_minutes
                } else if repetitions == 1 {
                    self.base_intervals[1]
                } else {
                    ((previous_interval as f32) * 1.2) as i64
                };
                (interval, KnowledgeState::Tentative)
            }
            Quality::Good => {
                let interval = if repetitions == 0 {
                    self.base_intervals[0]
                } else if repetitions == 1 {
                    self.base_intervals[1]
                } else {
                    ((previous_interval as f32) * ease_factor) as i64
                };
                let state = if next_rep >= 2 {
                    KnowledgeState::Mastered
                } else {
                    KnowledgeState::Tentative
                };
                (interval, state)
            }
            Quality::Easy => {
                let interval = if repetitions == 0 {
                    self.base_intervals[1]
                } else if repetitions == 1 {
                    self.base_intervals[2]
                } else {
                    ((previous_interval as f32) * ease_factor * 1.3) as i64
                };
                let state = if next_rep >= 2 {
                    KnowledgeState::Mastered
                } else {
                    KnowledgeState::Tentative
                };
                (interval, state)
            }
        };

        let max_minutes = self.max_interval_days * 24 * 60;
        interval_minutes = interval_minutes
            .min(max_minutes)
            .max(self.min_interval_minutes);
        let new_ease_factor = self.update_ease_factor(ease_factor, quality);

        (interval_minutes, new_ease_factor, state)
    }

    fn update_ease_factor(&self, current: f32, quality: Quality) -> f32 {
        let q = quality as u8 as f32; // 0..=3 mapped to SM-2 quality
        let new_ef = current + (0.1 - (3.0 - q) * (0.08 + (3.0 - q) * 0.02));
        new_ef.clamp(self.min_ease_factor, 3.0)
    }

    /// Calculate next review datetime
    pub fn next_review_at(&self, interval_minutes: i64) -> DateTime<Utc> {
        Utc::now() + Duration::minutes(interval_minutes)
    }

    /// Get all upcoming intervals for a concept (for preview)
    pub fn preview_intervals(
        &self,
        current_ef: f32,
        current_interval: i64,
        repetitions: u32,
    ) -> Vec<(Quality, i64, f32)> {
        let qualities = [Quality::Again, Quality::Hard, Quality::Good, Quality::Easy];
        qualities
            .iter()
            .map(|q| {
                let (interval, ef, _) = self.next_interval(
                    &ConceptProgress {
                        ease_factor: current_ef,
                        interval_minutes: current_interval,
                        repetitions,
                        state: KnowledgeState::Mastered,
                        ..Default::default()
                    },
                    *q,
                );
                (*q, interval, ef)
            })
            .collect()
    }
}

/// Review card for scheduling
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReviewCard {
    pub concept_id: String,
    pub user_id: Uuid,
    pub progress: ConceptProgress,
    pub next_review: DateTime<Utc>,
    pub priority: f32, // For sorting (lower = higher priority)
}

impl ReviewCard {
    pub fn is_due(&self) -> bool {
        Utc::now() >= self.next_review
    }

    pub fn days_overdue(&self) -> i64 {
        let duration = Utc::now().signed_duration_since(self.next_review);
        duration.num_days().max(0)
    }
}

/// Scheduler for managing review queues
pub struct ReviewScheduler {
    scheduler: Sm2Scheduler,
    cards: HashMap<String, ReviewCard>, // key: user_id:concept_id
}

impl ReviewScheduler {
    pub fn new() -> Self {
        Self {
            scheduler: Sm2Scheduler::default(),
            cards: HashMap::new(),
        }
    }

    pub fn add_or_update(&mut self, user_id: Uuid, concept_id: String, progress: ConceptProgress) {
        let interval = if progress.interval_minutes > 0 {
            progress.interval_minutes
        } else {
            self.scheduler.min_interval_minutes
        };
        let next_review = self.scheduler.next_review_at(interval);
        let priority = Self::calculate_priority(&progress, &next_review);

        self.cards.insert(
            format!("{}:{}", user_id, concept_id),
            ReviewCard {
                concept_id,
                user_id,
                progress,
                next_review,
                priority,
            },
        );
    }

    pub fn get_due_cards(&self, user_id: Uuid, limit: usize) -> Vec<ReviewCard> {
        let mut cards: Vec<_> = self
            .cards
            .values()
            .filter(|c| c.user_id == user_id && c.is_due())
            .cloned()
            .collect();

        cards.sort_by(|a, b| a.priority.total_cmp(&b.priority));
        cards.into_iter().take(limit).collect()
    }

    pub fn get_upcoming_cards(&self, user_id: Uuid, days: i64, limit: usize) -> Vec<ReviewCard> {
        let cutoff = Utc::now() + chrono::Duration::days(days);
        let mut cards: Vec<_> = self
            .cards
            .values()
            .filter(|c| c.user_id == user_id && c.next_review <= cutoff)
            .cloned()
            .collect();

        cards.sort_by_key(|c| c.next_review);
        cards.into_iter().take(limit).collect()
    }

    pub fn record_review(
        &mut self,
        user_id: Uuid,
        concept_id: &str,
        quality: Quality,
    ) -> Option<ReviewCard> {
        let key = format!("{}:{}", user_id, concept_id);
        let card = self.cards.get_mut(&key)?;

        let (interval, new_ef, new_state) = self.scheduler.next_interval(&card.progress, quality);

        card.progress.interval_minutes = interval;
        card.progress.ease_factor = new_ef;
        card.progress.state = new_state;
        card.progress.repetitions += 1;
        card.progress.last_reviewed = Some(Utc::now());
        card.next_review = self.scheduler.next_review_at(interval);
        card.priority = Self::calculate_priority(&card.progress, &card.next_review);

        Some(card.clone())
    }

    fn calculate_priority(progress: &ConceptProgress, next_review: &DateTime<Utc>) -> f32 {
        let overdue_days = Utc::now()
            .signed_duration_since(*next_review)
            .num_days()
            .max(0) as f32;
        let ease_factor = progress.ease_factor;
        let repetitions = progress.repetitions as f32;

        // Priority: overdue items first, then low ease factor, then low repetitions
        overdue_days * 100.0 + (3.0 - ease_factor) * 10.0 + (10.0 - repetitions.min(10.0))
    }
}

impl Default for ReviewScheduler {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sm2_again_resets() {
        let scheduler = Sm2Scheduler::default();
        let progress = ConceptProgress {
            interval_minutes: 10080, // 1 week
            ease_factor: 2.5,
            repetitions: 5,
            state: KnowledgeState::Mastered,
            ..Default::default()
        };

        let (interval, _ef, state) = scheduler.next_interval(&progress, Quality::Again);
        assert_eq!(interval, 10); // reset to 10 minutes
        assert_eq!(state, KnowledgeState::Practicing);
    }

    #[test]
    fn test_sm2_progression() {
        let scheduler = Sm2Scheduler::default();
        let mut progress = ConceptProgress {
            interval_minutes: 10,
            ease_factor: 2.5,
            repetitions: 0,
            state: KnowledgeState::Practicing,
            ..Default::default()
        };

        // Good -> Good -> Good should progress intervals
        let (i1, ef1, s1) = scheduler.next_interval(&progress, Quality::Good);
        progress.interval_minutes = i1;
        progress.ease_factor = ef1;
        progress.repetitions += 1;
        progress.state = s1;

        let (i2, ef2, s2) = scheduler.next_interval(&progress, Quality::Good);
        progress.interval_minutes = i2;
        progress.ease_factor = ef2;
        progress.repetitions += 1;
        progress.state = s2;

        let (i3, _, s3) = scheduler.next_interval(&progress, Quality::Good);

        assert!(i1 >= 10);
        assert!(i2 > i1);
        assert!(i3 > i2);
        assert_eq!(s3, KnowledgeState::Mastered);
    }

    #[test]
    fn test_scheduler_priority() {
        let mut scheduler = ReviewScheduler::new();
        let user_id = Uuid::new_v4();

        let progress1 = ConceptProgress {
            interval_minutes: 10080,
            ease_factor: 2.5,
            repetitions: 5,
            state: KnowledgeState::Mastered,
            last_reviewed: Some(Utc::now() - chrono::Duration::days(10)),
            ..Default::default()
        };

        let progress2 = ConceptProgress {
            interval_minutes: 10,
            ease_factor: 1.5,
            repetitions: 0,
            state: KnowledgeState::Practicing,
            last_reviewed: None,
            ..Default::default()
        };

        scheduler.add_or_update(user_id, "concept1".into(), progress1);
        scheduler.add_or_update(user_id, "concept2".into(), progress2);

        let upcoming = scheduler.get_upcoming_cards(user_id, 30, 10);
        assert_eq!(upcoming.len(), 2);
        // concept2 has the shorter interval, so it is scheduled first.
        assert_eq!(upcoming[0].concept_id, "concept2");
    }
}
