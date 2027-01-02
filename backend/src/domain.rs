use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// One graded node of a learning competency map (see docs/specs/learning-engine.md).
#[derive(Debug, Clone, Serialize)]
pub struct Concept {
    pub id: &'static str,
    pub title: &'static str,
    pub objective: &'static str,
    pub prerequisites: &'static [&'static str],
    /// Learning track this concept belongs to (`web` or `frontend`).
    pub track: &'static str,
    /// Mind-map topic this concept proves (one graded node per topic max).
    pub topic: Option<&'static str>,
}

/// Mastery evidence state. Transitions are defined in `learning::evaluate`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum KnowledgeState {
    NotStarted,
    Introduced,
    Practicing,
    Tentative,
    Mastered,
    NeedsReview,
}

impl KnowledgeState {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::NotStarted => "not_started",
            Self::Introduced => "introduced",
            Self::Practicing => "practicing",
            Self::Tentative => "tentative",
            Self::Mastered => "mastered",
            Self::NeedsReview => "needs_review",
        }
    }
}

/// Quality ratings for SM-2 algorithm
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[repr(u8)]
pub enum Quality {
    Again = 0, // Complete blackout
    Hard = 1,  // Incorrect but recognized
    Good = 2,  // Correct with difficulty
    Easy = 3,  // Perfect recall
}

impl Quality {
    pub fn from_score(score: u8, passed: bool) -> Self {
        match (passed, score) {
            (false, _) => Quality::Again,
            (true, 95..=96) => Quality::Hard,
            (true, 97..=98) => Quality::Good,
            (true, 99..=100) => Quality::Easy,
            _ => Quality::Hard,
        }
    }
}

/// One graded Active Recall attempt. Scoring is deterministic (keyword
/// rubric in `learning`); AI grading is not used as mastery evidence.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttemptRecord {
    pub user_id: uuid::Uuid,
    pub concept_id: String,
    pub question: String,
    pub answer: String,
    pub score: u32,
    pub passed: bool,
    pub evaluated_at: i64,
}

/// Per-user, per-concept progress derived from attempts.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConceptProgress {
    pub concept_id: String,
    pub state: KnowledgeState,
    pub attempts: u32,
    pub passes: u32,
    pub best_score: u32,
    pub last_evaluated_at: i64,
    /// SM-2 Spaced Repetition fields
    pub interval_minutes: i64,
    pub ease_factor: f32,
    pub repetitions: u32,
    pub last_reviewed: Option<DateTime<Utc>>,
}

impl Default for ConceptProgress {
    fn default() -> Self {
        Self {
            concept_id: String::new(),
            state: KnowledgeState::NotStarted,
            attempts: 0,
            passes: 0,
            best_score: 0,
            last_evaluated_at: 0,
            interval_minutes: 0,
            ease_factor: 2.5,
            repetitions: 0,
            last_reviewed: None,
        }
    }
}

/// User learning goal
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct UserGoal {
    pub id: Uuid,
    pub user_id: Uuid,
    pub objective: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

/// User selected track
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct UserTrack {
    pub id: Uuid,
    pub user_id: Uuid,
    pub track_id: String,
    pub selected_at: chrono::DateTime<chrono::Utc>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

/// Per-topic code practice progress. Code practice is an optional layer on top
/// of Active Recall: it unlocks the next topic only when the learner has opted
/// into code learning and passed the exercise (score >= 95).
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct CodeProgress {
    pub topic_id: String,
    pub attempts: i32,
    pub passes: i32,
    pub best_score: i32,
    pub passed: bool,
}
