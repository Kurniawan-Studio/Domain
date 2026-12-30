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
#[derive(Debug, Clone)]
pub struct ConceptProgress {
    pub concept_id: String,
    pub state: KnowledgeState,
    pub attempts: u32,
    pub passes: u32,
    pub best_score: u32,
    pub last_evaluated_at: i64,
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
