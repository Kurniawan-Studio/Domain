use crate::catalog::{
    ChapterDef, TRACKS, TrackDef, chapter_guide, chapter_phase, chapter_sources,
    is_ai_collaboration, phase_label,
};
use crate::domain::{
    AttemptRecord, CodeProgress, Concept, ConceptProgress, KnowledgeState, Quality,
};
use crate::exercises::find_code_exercise;
use crate::learning::spaced_repetition::Sm2Scheduler;
use crate::persistence::PostgresRepo;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use thiserror::Error;

pub mod analytics;
pub mod grading;
pub mod graph;
pub mod spaced_repetition;

use crate::recall::{CATALOG, ConceptDef};

const PASS_SCORE: u32 = 95;
const MASTERY_PASSES: u32 = 2;
const MASTERY_MIN_BEST: u32 = 95;
const MAX_ANSWER_CHARS: usize = 4000;
const MAX_GOAL_CHARS: usize = 500;
const MAX_CODE_CHARS: usize = 20_000;

#[derive(Debug, Error)]
pub enum EngineError {
    #[error("not found: {0}")]
    NotFound(String),
    #[error("validation: {0}")]
    Validation(String),
    #[error("database: {0}")]
    Database(#[from] sqlx::Error),
}

impl EngineError {
    pub fn is_not_found(&self) -> bool {
        matches!(self, Self::NotFound(_))
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct ConceptDetail {
    pub concept: Concept,
    pub question: &'static str,
    pub state: KnowledgeState,
    pub attempts: u32,
    pub passes: u32,
    pub best_score: u32,
    pub ready: bool,
    /// True once the learner has opened the linked topic's material.
    /// Attempts are rejected until this is true (material first, then questions).
    pub material_viewed: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct TrackSummary {
    pub id: &'static str,
    pub title: &'static str,
    pub subtitle: &'static str,
    pub chapters: u32,
    pub core_chapters: u32,
    pub topics: u32,
    pub core_topics: u32,
    pub expert_topics: u32,
    pub mastered_topics: u32,
    pub completed_topics: u32,
    pub mastered_concepts: u32,
    pub ready: bool,
    pub selected: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChapterSummary {
    pub id: &'static str,
    pub number: u8,
    pub title: &'static str,
    pub subtitle: &'static str,
    pub phase: &'static str,
    pub phase_label: &'static str,
    pub guide: &'static str,
    pub sources: &'static [(&'static str, &'static str)],
    pub ready: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct TopicSummary {
    pub id: &'static str,
    pub title: &'static str,
    pub detail: &'static str,
    pub chapter_id: &'static str,
    pub chapter_number: u8,
    pub phase: &'static str,
    pub phase_label: &'static str,
    pub ready: bool,
    pub graded: bool,
    pub completed: bool,
    pub state: KnowledgeState,
    pub attempts: u32,
    pub code_available: bool,
    pub code_required: bool,
    pub code_passed: bool,
    pub code_best_score: u32,
    pub code_attempts: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct TrackDetail {
    pub track: TrackSummary,
    pub chapters: Vec<ChapterSummary>,
    pub topics: Vec<TopicSummary>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttemptOutcome {
    pub record: AttemptRecord,
    pub state: KnowledgeState,
    pub passes: u32,
    pub best_score: u32,
    pub next: Option<Concept>,
    pub topic_id: Option<String>,
    pub code_required: bool,
    pub code_passed: bool,
    pub topic_completed: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct CodeAttemptOutcome {
    pub topic_id: String,
    pub score: u32,
    pub passed: bool,
    pub matched_elements: Vec<String>,
    pub missing_elements: Vec<String>,
    pub total_elements: u32,
    pub attempts: u32,
    pub passes: u32,
    pub best_score: u32,
    pub topic_completed: bool,
    pub feedback: String,
    pub next: Option<Concept>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GoalRequest {
    pub objective: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct GoalOutcome {
    pub objective: String,
    pub next: Option<Concept>,
}

#[derive(Debug, Clone, Default)]
struct UserProgress {
    goal: Option<String>,
    track: Option<String>,
    viewed_topics: std::collections::HashSet<String>,
    concepts: std::collections::HashMap<String, ConceptProgress>,
    code_learning: bool,
    code_progress: std::collections::HashMap<String, CodeProgress>,
}

#[derive(Clone)]
pub struct LearningEngine {
    repo: Arc<PostgresRepo>,
}

impl LearningEngine {
    pub fn new(repo: PostgresRepo) -> Self {
        Self {
            repo: Arc::new(repo),
        }
    }

    /// Full catalog as plain concepts, used by the knowledge graph and analytics.
    pub fn all_concepts() -> Vec<Concept> {
        CATALOG.iter().map(|d| d.concept.clone()).collect()
    }

    pub fn catalog_ids() -> Vec<&'static str> {
        CATALOG.iter().map(|d| d.concept.id).collect()
    }

    fn find(id: &str) -> Result<&'static ConceptDef, EngineError> {
        CATALOG
            .iter()
            .find(|d| d.concept.id == id)
            .ok_or_else(|| EngineError::NotFound(format!("concept '{id}' not found")))
    }

    async fn load_user_progress(&self, user_id: uuid::Uuid) -> Result<UserProgress, EngineError> {
        let progress_rows = self.repo.list_concept_progress(user_id).await?;
        let goal = self.repo.get_goal(user_id).await?;
        let track = self.repo.get_track(user_id).await?;
        let viewed_topics: std::collections::HashSet<String> = self
            .repo
            .list_topic_views(user_id)
            .await?
            .into_iter()
            .collect();
        let code_learning = self.repo.get_code_learning(user_id).await?;
        let code_progress: std::collections::HashMap<String, CodeProgress> = self
            .repo
            .list_code_progress(user_id)
            .await?
            .into_iter()
            .map(|row| (row.topic_id.clone(), row))
            .collect();

        let mut concepts = std::collections::HashMap::new();
        for row in progress_rows {
            let state = match row.state.as_str() {
                "not_started" => KnowledgeState::NotStarted,
                "introduced" => KnowledgeState::Introduced,
                "practicing" => KnowledgeState::Practicing,
                "tentative" => KnowledgeState::Tentative,
                "mastered" => KnowledgeState::Mastered,
                "needs_review" => KnowledgeState::NeedsReview,
                _ => KnowledgeState::NotStarted,
            };
            concepts.insert(
                row.concept_id.clone(),
                ConceptProgress {
                    concept_id: row.concept_id,
                    state,
                    attempts: row.attempts as u32,
                    passes: row.passes as u32,
                    best_score: row.best_score as u32,
                    last_evaluated_at: row.last_evaluated_at.map(|dt| dt.timestamp()).unwrap_or(0),
                    interval_minutes: row.interval_minutes,
                    ease_factor: row.ease_factor,
                    repetitions: row.repetitions.max(0) as u32,
                    last_reviewed: row.last_reviewed,
                },
            );
        }

        Ok(UserProgress {
            goal,
            track,
            viewed_topics,
            concepts,
            code_learning,
            code_progress,
        })
    }

    fn progress_of(user: &UserProgress, id: &str) -> ConceptProgress {
        user.concepts
            .get(id)
            .cloned()
            .unwrap_or_else(|| ConceptProgress {
                concept_id: id.to_string(),
                ..Default::default()
            })
    }

    fn is_ready(user: &UserProgress, def: &ConceptDef) -> bool {
        def.concept.prerequisites.iter().all(|pre| {
            matches!(
                Self::progress_of(user, pre).state,
                KnowledgeState::Tentative | KnowledgeState::Mastered
            )
        })
    }

    fn detail(user: &UserProgress, def: &ConceptDef) -> ConceptDetail {
        let p = Self::progress_of(user, def.concept.id);
        ConceptDetail {
            concept: def.concept.clone(),
            question: def.question,
            state: p.state,
            attempts: p.attempts,
            passes: p.passes,
            best_score: p.best_score,
            ready: Self::is_ready(user, def),
            material_viewed: def
                .concept
                .topic
                .map(|t| user.viewed_topics.contains(t))
                .unwrap_or(true),
        }
    }

    fn code_exercise(
        track_id: &str,
        topic_id: &str,
    ) -> Option<&'static crate::exercises::CodeExerciseDef> {
        if is_ai_collaboration(track_id, topic_id) {
            return None;
        }
        find_code_exercise(topic_id)
    }

    fn code_required(user: &UserProgress, track_id: &str, topic_id: &str) -> bool {
        user.code_learning && Self::code_exercise(track_id, topic_id).is_some()
    }

    fn code_passed(user: &UserProgress, topic_id: &str) -> bool {
        user.code_progress
            .get(topic_id)
            .map(|p| p.passed)
            .unwrap_or(false)
    }

    fn code_ok(user: &UserProgress, track_id: &str, topic_id: &str) -> bool {
        !Self::code_required(user, track_id, topic_id) || Self::code_passed(user, topic_id)
    }

    fn graded_topic(
        chapter: &ChapterDef,
        topic: &crate::catalog::TopicDef,
    ) -> Option<&'static str> {
        CATALOG
            .iter()
            .find(|d| {
                d.concept.topic == Some(topic.id) && chapter.topics.iter().any(|t| t.id == topic.id)
            })
            .map(|d| d.concept.id)
    }

    /// A topic is completed when its Active Recall concept has been passed
    /// (Tentative or Mastered) and, if code learning is enabled and the topic
    /// is not an AI-collaboration lesson, its code exercise has also passed.
    fn topic_complete(
        user: &UserProgress,
        track: &TrackDef,
        chapter: &ChapterDef,
        topic: &crate::catalog::TopicDef,
    ) -> bool {
        let recall_ok = Self::graded_topic(chapter, topic)
            .map(|id| {
                matches!(
                    Self::progress_of(user, id).state,
                    KnowledgeState::Tentative | KnowledgeState::Mastered
                )
            })
            .unwrap_or(false);
        recall_ok && Self::code_ok(user, track.id, topic.id)
    }

    fn chapter_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
    ) -> Result<bool, EngineError> {
        if chapter_idx == 0 {
            return Ok(true);
        }
        for prev in &track.chapters[..chapter_idx] {
            if let Some(last_topic) = prev.topics.last()
                && !Self::topic_complete(user, track, prev, last_topic)
            {
                return Ok(false);
            }
        }
        Ok(true)
    }

    fn topic_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
        topic_idx: usize,
    ) -> Result<bool, EngineError> {
        if !Self::chapter_ready(user, track, chapter_idx)? {
            return Ok(false);
        }
        if topic_idx == 0 {
            return Ok(true);
        }
        let chapter = &track.chapters[chapter_idx];
        let prev = &chapter.topics[topic_idx - 1];
        Ok(Self::topic_complete(user, track, chapter, prev))
    }

    fn topic_state(user: &UserProgress, topic: &crate::catalog::TopicDef) -> KnowledgeState {
        match CATALOG.iter().find(|d| d.concept.topic == Some(topic.id)) {
            Some(def) => Self::progress_of(user, def.concept.id).state,
            None => KnowledgeState::NotStarted,
        }
    }

    fn active_track(user: &UserProgress) -> Option<String> {
        user.track.clone()
    }

    fn next_concept(user: &UserProgress) -> Option<Concept> {
        let active = Self::active_track(user);
        for track in TRACKS {
            if active.as_deref().is_some_and(|t| t != track.id) {
                continue;
            }
            for (ci, chapter) in track.chapters.iter().enumerate() {
                for (ti, topic) in chapter.topics.iter().enumerate() {
                    if Self::topic_complete(user, track, chapter, topic) {
                        continue;
                    }
                    if !Self::topic_ready(user, track, ci, ti).unwrap_or(false) {
                        continue;
                    }
                    let Some(concept_id) = Self::graded_topic(chapter, topic) else {
                        continue;
                    };
                    if let Ok(def) = Self::find(concept_id)
                        && (Self::progress_of(user, concept_id).state != KnowledgeState::NotStarted
                            || Self::is_ready(user, def))
                    {
                        return Some(def.concept.clone());
                    }
                }
            }
        }
        None
    }

    fn next_topic_step(user: &UserProgress) -> Option<serde_json::Value> {
        let active = Self::active_track(user);
        for track in TRACKS {
            if active.as_deref().is_some_and(|t| t != track.id) {
                continue;
            }
            for (ci, chapter) in track.chapters.iter().enumerate() {
                for (ti, topic) in chapter.topics.iter().enumerate() {
                    if Self::topic_complete(user, track, chapter, topic) {
                        continue;
                    }
                    if !Self::topic_ready(user, track, ci, ti).unwrap_or(false) {
                        continue;
                    }
                    let concept_id = Self::graded_topic(chapter, topic);
                    let concept_passed = concept_id
                        .map(|id| {
                            matches!(
                                Self::progress_of(user, id).state,
                                KnowledgeState::Tentative | KnowledgeState::Mastered
                            )
                        })
                        .unwrap_or(false);
                    let viewed = user.viewed_topics.contains(topic.id);
                    let concept_attempts = concept_id
                        .map(|id| Self::progress_of(user, id).attempts)
                        .unwrap_or(0);
                    let code_required = Self::code_required(user, track.id, topic.id);
                    let code_passed = Self::code_passed(user, topic.id);
                    let code_attempts = user
                        .code_progress
                        .get(topic.id)
                        .map(|p| p.attempts.max(0) as u32)
                        .unwrap_or(0);
                    let action = if !viewed {
                        "material"
                    } else if !concept_passed {
                        "recall"
                    } else if code_required && !code_passed {
                        "code"
                    } else {
                        "material"
                    };
                    let phase = chapter_phase(track, ci);
                    return Some(serde_json::json!({
                        "track_id": track.id,
                        "topic_id": topic.id,
                        "title": topic.title,
                        "detail": topic.detail,
                        "chapter_id": chapter.id,
                        "chapter_number": chapter.number,
                        "phase": phase,
                        "phase_label": phase_label(phase),
                        "concept_id": concept_id,
                        "action": action,
                        "attempts": concept_attempts,
                        "code_attempts": code_attempts,
                        "code_required": code_required,
                        "code_passed": code_passed,
                    }));
                }
            }
        }
        None
    }

    pub async fn list_concepts(
        &self,
        user_id: uuid::Uuid,
    ) -> Result<Vec<ConceptDetail>, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let track = Self::active_track(&user);
        Ok(CATALOG
            .iter()
            .filter(|d| track.as_ref().is_none_or(|t| d.concept.track == t.as_str()))
            .map(|d| Self::detail(&user, d))
            .collect())
    }

    fn summarize_track(
        user: &UserProgress,
        track: &TrackDef,
        selected: Option<&str>,
    ) -> TrackSummary {
        let mut topics = 0u32;
        let mut core_topics = 0u32;
        let mut completed_topics = 0u32;
        let mut mastered_topics = 0u32;
        for (ci, chapter) in track.chapters.iter().enumerate() {
            let is_core = ci < track.core_chapters as usize;
            for topic in chapter.topics {
                topics += 1;
                if is_core {
                    core_topics += 1;
                }
                if Self::topic_complete(user, track, chapter, topic) {
                    completed_topics += 1;
                }
                if Self::topic_state(user, topic) == KnowledgeState::Mastered {
                    mastered_topics += 1;
                }
            }
        }
        let mastered_concepts = if selected == Some(track.id) {
            CATALOG
                .iter()
                .filter(|d| d.concept.track == track.id)
                .filter(|d| Self::progress_of(user, d.concept.id).state == KnowledgeState::Mastered)
                .count() as u32
        } else {
            0
        };
        TrackSummary {
            id: track.id,
            title: track.title,
            subtitle: track.subtitle,
            chapters: track.chapters.len() as u32,
            core_chapters: track.core_chapters as u32,
            topics,
            core_topics,
            expert_topics: topics - core_topics,
            mastered_topics,
            completed_topics,
            mastered_concepts,
            ready: selected.is_none() || selected == Some(track.id),
            selected: selected == Some(track.id),
        }
    }

    pub async fn list_tracks(&self, user_id: uuid::Uuid) -> Result<Vec<TrackSummary>, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let selected = Self::active_track(&user);

        Ok(TRACKS
            .iter()
            .map(|track| Self::summarize_track(&user, track, selected.as_deref()))
            .collect())
    }

    pub async fn get_track(
        &self,
        user_id: uuid::Uuid,
        track_id: &str,
    ) -> Result<TrackDetail, EngineError> {
        let track = crate::catalog::find_track(track_id)
            .ok_or_else(|| EngineError::NotFound(format!("track '{track_id}' not found")))?;
        let user = self.load_user_progress(user_id).await?;
        let selected = Self::active_track(&user);

        let mut chapters = Vec::new();
        let mut topics = Vec::new();

        for (ci, chapter) in track.chapters.iter().enumerate() {
            let ready = Self::chapter_ready(&user, track, ci)?;
            let phase = chapter_phase(track, ci);
            chapters.push(ChapterSummary {
                id: chapter.id,
                number: chapter.number,
                title: chapter.title,
                subtitle: chapter.subtitle,
                phase,
                phase_label: phase_label(phase),
                guide: chapter_guide(chapter.id),
                sources: chapter_sources(chapter.id),
                ready,
            });
            for (ti, topic) in chapter.topics.iter().enumerate() {
                let code_progress = user.code_progress.get(topic.id);
                let graded_topic = Self::graded_topic(chapter, topic);
                topics.push(TopicSummary {
                    id: topic.id,
                    title: topic.title,
                    detail: topic.detail,
                    chapter_id: chapter.id,
                    chapter_number: chapter.number,
                    phase,
                    phase_label: phase_label(phase),
                    ready: Self::topic_ready(&user, track, ci, ti)?,
                    graded: graded_topic.is_some(),
                    completed: Self::topic_complete(&user, track, chapter, topic),
                    state: Self::topic_state(&user, topic),
                    attempts: graded_topic
                        .map(|id| Self::progress_of(&user, id).attempts)
                        .unwrap_or(0),
                    code_available: Self::code_exercise(track.id, topic.id).is_some(),
                    code_required: Self::code_required(&user, track.id, topic.id),
                    code_passed: code_progress.map(|p| p.passed).unwrap_or(false),
                    code_best_score: code_progress
                        .map(|p| p.best_score.max(0) as u32)
                        .unwrap_or(0),
                    code_attempts: code_progress.map(|p| p.attempts.max(0) as u32).unwrap_or(0),
                });
            }
        }

        let summary = Self::summarize_track(&user, track, selected.as_deref());

        Ok(TrackDetail {
            track: summary,
            chapters,
            topics,
        })
    }

    pub async fn get_topic(
        &self,
        user_id: uuid::Uuid,
        track_id: &str,
        topic_id: &str,
    ) -> Result<serde_json::Value, EngineError> {
        let (track, chapter, topic) = crate::catalog::find_topic(topic_id)
            .filter(|(t, _, _)| t.id == track_id)
            .ok_or_else(|| EngineError::NotFound(format!("topic '{topic_id}' not found")))?;
        let mut user = self.load_user_progress(user_id).await?;
        let ci = track
            .chapters
            .iter()
            .position(|c| c.id == chapter.id)
            .ok_or_else(|| EngineError::Validation("catalog chapter index missing".into()))?;
        let ti = chapter
            .topics
            .iter()
            .position(|t| t.id == topic.id)
            .ok_or_else(|| EngineError::Validation("catalog topic index missing".into()))?;

        if !Self::topic_ready(&user, track, ci, ti)? {
            return Err(EngineError::NotFound(format!(
                "topic '{topic_id}' is locked"
            )));
        }

        // Serving the material counts as viewing it: attempts for this
        // topic's concept are only accepted after this point.
        self.repo.record_topic_view(user_id, topic.id).await?;
        user.viewed_topics.insert(topic.id.to_string());

        let concept = CATALOG
            .iter()
            .find(|d| d.concept.topic == Some(topic.id))
            .map(|d| Self::detail(&user, d));

        let phase = chapter_phase(track, ci);
        let exercise = Self::code_exercise(track.id, topic.id);
        let code_progress = user.code_progress.get(topic.id);
        let code_exercise = exercise.map(|ex| {
            serde_json::json!({
                "topic_id": ex.topic_id,
                "language": ex.language,
                "title": ex.title,
                "prompt": ex.prompt,
                "starter": ex.starter,
                "hints": ex.hints,
                "required_elements": ex.keywords,
                "min_length": ex.min_length,
            })
        });

        Ok(serde_json::json!({
            "id": topic.id,
            "track_id": track.id,
            "title": topic.title,
            "detail": topic.detail,
            "brief": topic.brief,
            "points": topic.points,
            "chapter_id": chapter.id,
            "chapter_number": chapter.number,
            "chapter_title": chapter.title,
            "phase": phase,
            "phase_label": phase_label(phase),
            "chapter_guide": chapter_guide(chapter.id),
            "sources": chapter_sources(chapter.id),
            "state": Self::topic_state(&user, topic),
            "completed": Self::topic_complete(&user, track, chapter, topic),
            "material_viewed": true,
            "concept": concept,
            "code_learning": user.code_learning,
            "code_required": Self::code_required(&user, track.id, topic.id),
            "code_available": exercise.is_some(),
            "code_passed": code_progress.map(|p| p.passed).unwrap_or(false),
            "code_best_score": code_progress.map(|p| p.best_score.max(0) as u32).unwrap_or(0),
            "code_attempts": code_progress.map(|p| p.attempts.max(0) as u32).unwrap_or(0),
            "code_exercise": code_exercise,
        }))
    }

    pub async fn select_track(
        &self,
        user_id: uuid::Uuid,
        track_id: &str,
    ) -> Result<TrackSummary, EngineError> {
        let track = crate::catalog::find_track(track_id)
            .ok_or_else(|| EngineError::NotFound(format!("track '{track_id}' not found")))?;
        self.repo.upsert_track(user_id, track_id).await?;
        let user = self.load_user_progress(user_id).await?;
        Ok(Self::summarize_track(&user, track, Some(track_id)))
    }

    /// Cancel the active track selection. Progress (concept states,
    /// attempts, SM-2 schedules) is preserved in its own tables; only
    /// the `user_tracks` selection row is removed.
    pub async fn cancel_track(
        &self,
        user_id: uuid::Uuid,
        track_id: &str,
    ) -> Result<TrackSummary, EngineError> {
        crate::catalog::find_track(track_id)
            .ok_or_else(|| EngineError::NotFound(format!("track '{track_id}' not found")))?;
        self.repo.delete_track(user_id, track_id).await?;
        self.list_tracks(user_id)
            .await?
            .into_iter()
            .find(|t| t.id == track_id)
            .ok_or_else(|| EngineError::NotFound(format!("track '{track_id}' not found")))
    }

    pub async fn get_concept(
        &self,
        user_id: uuid::Uuid,
        id: &str,
    ) -> Result<ConceptDetail, EngineError> {
        let def = Self::find(id)?;
        let user = self.load_user_progress(user_id).await?;
        if let Some(active) = Self::active_track(&user)
            && def.concept.track != active.as_str()
        {
            return Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{active}'"
            )));
        }
        Ok(Self::detail(&user, def))
    }

    pub async fn introduce(
        &self,
        user_id: uuid::Uuid,
        id: &str,
    ) -> Result<ConceptDetail, EngineError> {
        let def = Self::find(id)?;
        let mut user = self.load_user_progress(user_id).await?;
        if let Some(active) = Self::active_track(&user)
            && def.concept.track != active.as_str()
        {
            return Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{active}'"
            )));
        }
        let entry = user
            .concepts
            .entry(id.to_string())
            .or_insert_with(|| ConceptProgress {
                concept_id: id.to_string(),
                ..Default::default()
            });
        if entry.state == KnowledgeState::NotStarted {
            entry.state = KnowledgeState::Introduced;
            self.repo
                .upsert_concept_progress(user_id, &entry.clone())
                .await?;
        }
        Ok(Self::detail(&user, def))
    }

    pub async fn set_goal(
        &self,
        user_id: uuid::Uuid,
        objective: &str,
    ) -> Result<GoalOutcome, EngineError> {
        let objective = objective.trim();
        if objective.is_empty() {
            return Err(EngineError::Validation(
                "objective must not be empty".into(),
            ));
        }
        if objective.chars().count() > MAX_GOAL_CHARS {
            return Err(EngineError::Validation(format!(
                "objective must be at most {MAX_GOAL_CHARS} characters"
            )));
        }
        self.repo.upsert_goal(user_id, objective).await?;

        let mut user = self.load_user_progress(user_id).await?;
        user.goal = Some(objective.to_string());
        Ok(GoalOutcome {
            objective: objective.to_string(),
            next: Self::next_concept(&user),
        })
    }

    pub async fn submit_attempt(
        &self,
        user_id: uuid::Uuid,
        id: &str,
        answer: &str,
    ) -> Result<AttemptOutcome, EngineError> {
        let def = Self::find(id)?;
        let answer = answer.trim();
        if answer.is_empty() {
            return Err(EngineError::Validation("answer must not be empty".into()));
        }
        if answer.chars().count() > MAX_ANSWER_CHARS {
            return Err(EngineError::Validation(format!(
                "answer must be at most {MAX_ANSWER_CHARS} characters"
            )));
        }

        let mut user = self.load_user_progress(user_id).await?;
        if let Some(topic_id) = def.concept.topic
            && !user.viewed_topics.contains(topic_id)
        {
            return Err(EngineError::Validation(
                "Baca materinya dulu sebelum menjawab soal ini. Buka topiknya di peta jalur, pahami materinya, lalu kembali lagi ke soal."
                    .into(),
            ));
        }

        let (score, passed) = Self::grade(def, answer);
        let now = Utc::now();
        if let Some(active) = Self::active_track(&user)
            && def.concept.track != active.as_str()
        {
            return Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{active}'"
            )));
        }

        let entry = user
            .concepts
            .entry(id.to_string())
            .or_insert_with(|| ConceptProgress {
                concept_id: id.to_string(),
                ..Default::default()
            });
        entry.attempts += 1;
        entry.best_score = entry.best_score.max(score);
        entry.last_evaluated_at = now.timestamp();
        if passed {
            entry.passes += 1;
        }
        entry.state = Self::next_state(entry.state, entry.passes, entry.best_score, passed);

        // SM-2 spaced repetition scheduling: interval + ease factor + repetitions.
        let scheduler = Sm2Scheduler::default();
        let quality = Quality::from_score(score as u8, passed);
        let (interval_minutes, ease_factor, _sm2_state) = scheduler.next_interval(entry, quality);
        entry.interval_minutes = interval_minutes;
        entry.ease_factor = ease_factor;
        entry.repetitions = match quality {
            Quality::Again => 0,
            _ => entry.repetitions + 1,
        };
        entry.last_reviewed = Some(now);

        let entry_state = entry.state;
        let entry_passes = entry.passes;
        let entry_best_score = entry.best_score;
        self.repo
            .upsert_concept_progress(user_id, &entry.clone())
            .await?;

        let record = AttemptRecord {
            user_id,
            concept_id: id.to_string(),
            question: def.question.to_string(),
            answer: answer.to_string(),
            score,
            passed,
            evaluated_at: now.timestamp(),
        };
        self.repo.create_attempt(&record).await?;

        let mut topic_id_out: Option<String> = None;
        let mut code_required = false;
        let mut code_passed = false;
        let mut topic_completed = true;
        let mut next = None;
        if let Some(topic_id) = def.concept.topic
            && let Some((track, chapter, topic)) = crate::catalog::find_topic(topic_id)
        {
            topic_id_out = Some(topic_id.to_string());
            code_required = Self::code_required(&user, track.id, topic_id);
            code_passed = Self::code_passed(&user, topic_id);
            topic_completed = Self::topic_complete(&user, track, chapter, topic);
        }
        if topic_completed {
            next = Self::next_concept(&user);
        }

        Ok(AttemptOutcome {
            state: entry_state,
            passes: entry_passes,
            best_score: entry_best_score,
            next,
            topic_id: topic_id_out,
            code_required,
            code_passed,
            topic_completed,
            record,
        })
    }

    fn grade_code(
        exercise: &'static crate::exercises::CodeExerciseDef,
        code: &str,
    ) -> (u32, bool, Vec<String>, Vec<String>) {
        let trimmed = code.trim();
        let haystack = trimmed.to_lowercase();
        let total = exercise.keywords.len() as u32;
        let mut matched = Vec::new();
        let mut missing = Vec::new();
        for keyword in exercise.keywords {
            if haystack.contains(&keyword.to_lowercase()) {
                matched.push((*keyword).to_string());
            } else {
                missing.push((*keyword).to_string());
            }
        }
        let mut score = (matched.len() as u32 * 100).checked_div(total).unwrap_or(0);
        if trimmed.chars().count() < exercise.min_length {
            score = score.min(50);
        }
        let passed = score >= PASS_SCORE && trimmed.chars().count() >= exercise.min_length;
        (score, passed, matched, missing)
    }

    /// Grade a code practice submission, persist the attempt, and return the
    /// updated topic progress. Code practice is only required when the learner
    /// has enabled code learning and the topic is not AI-collaboration.
    pub async fn submit_code_attempt(
        &self,
        user_id: uuid::Uuid,
        track_id: &str,
        topic_id: &str,
        code: &str,
    ) -> Result<CodeAttemptOutcome, EngineError> {
        let (track, chapter, topic) = crate::catalog::find_topic(topic_id)
            .filter(|(t, _, _)| t.id == track_id)
            .ok_or_else(|| EngineError::NotFound(format!("topic '{topic_id}' not found")))?;
        let code = code.trim();
        if code.is_empty() {
            return Err(EngineError::Validation("Kode tidak boleh kosong".into()));
        }
        if code.chars().count() > MAX_CODE_CHARS {
            return Err(EngineError::Validation(format!(
                "Kode maksimal {MAX_CODE_CHARS} karakter"
            )));
        }
        let mut user = self.load_user_progress(user_id).await?;
        if !user.viewed_topics.contains(topic.id) {
            return Err(EngineError::Validation(
                "Baca materinya dulu sebelum mengerjakan latihan kode.".into(),
            ));
        }
        if !user.code_learning {
            return Err(EngineError::Validation(
                "Latihan kode sedang dinonaktifkan di pengaturan akunmu.".into(),
            ));
        }
        let exercise = Self::code_exercise(track.id, topic.id).ok_or_else(|| {
            EngineError::Validation(
                "Topik ini fokus bekerja bersama AI; latihan kode tidak tersedia.".into(),
            )
        })?;

        let (score, passed, matched, missing) = Self::grade_code(exercise, code);
        let progress = self
            .repo
            .record_code_attempt(
                user_id,
                topic.id,
                exercise.language,
                code,
                score,
                passed,
                &missing,
            )
            .await?;
        user.code_progress
            .insert(topic.id.to_string(), progress.clone());

        let topic_completed = Self::topic_complete(&user, track, chapter, topic);
        let next = if topic_completed {
            Self::next_concept(&user)
        } else {
            None
        };
        let feedback = if passed {
            "Latihan kode lolos. Elemen wajib sudah lengkap dan kode cukup panjang.".to_string()
        } else if code.chars().count() < exercise.min_length {
            format!(
                "Kode belum cukup panjang (minimal {} karakter) dan/atau elemen wajib belum lengkap: {}.",
                exercise.min_length,
                missing.join(", ")
            )
        } else {
            format!(
                "Elemen wajib yang belum muncul: {}. Lengkapi lalu coba lagi (skor minimal {}).",
                missing.join(", "),
                PASS_SCORE
            )
        };

        Ok(CodeAttemptOutcome {
            topic_id: topic.id.to_string(),
            score,
            passed,
            matched_elements: matched,
            missing_elements: missing,
            total_elements: exercise.keywords.len() as u32,
            attempts: progress.attempts.max(0) as u32,
            passes: progress.passes.max(0) as u32,
            best_score: progress.best_score.max(0) as u32,
            topic_completed,
            feedback,
            next,
        })
    }

    pub async fn progress_summary(
        &self,
        user_id: uuid::Uuid,
    ) -> Result<serde_json::Value, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let active = Self::active_track(&user);
        let scoped: Vec<_> = CATALOG
            .iter()
            .filter(|d| {
                active
                    .as_ref()
                    .is_none_or(|t| d.concept.track == t.as_str())
            })
            .collect();
        let mastered = scoped
            .iter()
            .filter(|d| Self::progress_of(&user, d.concept.id).state == KnowledgeState::Mastered)
            .count();
        let attempts = self.repo.count_attempts(user_id).await?;

        let mut total_topics = 0u32;
        let mut completed_topics = 0u32;
        let mut core_topics = 0u32;
        let mut core_completed = 0u32;
        let mut expert_completed = 0u32;
        for track in TRACKS {
            if active.as_deref().is_some_and(|t| t != track.id) {
                continue;
            }
            for (ci, chapter) in track.chapters.iter().enumerate() {
                let is_core = ci < track.core_chapters as usize;
                for topic in chapter.topics {
                    total_topics += 1;
                    if is_core {
                        core_topics += 1;
                    }
                    if Self::topic_complete(&user, track, chapter, topic) {
                        completed_topics += 1;
                        if is_core {
                            core_completed += 1;
                        } else {
                            expert_completed += 1;
                        }
                    }
                }
            }
        }

        Ok(serde_json::json!({
            "user_id": user_id.to_string(),
            "goal": user.goal,
            "track": active,
            "total_concepts": scoped.len(),
            "mastered": mastered,
            "attempts": attempts,
            "total_topics": total_topics,
            "completed_topics": completed_topics,
            "core_topics": core_topics,
            "core_completed": core_completed,
            "expert_completed": expert_completed,
            "job_ready": core_topics > 0 && core_completed == core_topics,
            "code_learning": user.code_learning,
            "next": Self::next_concept(&user),
            "next_topic": Self::next_topic_step(&user),
        }))
    }

    /// Review cards that are due now, most overdue first.
    pub async fn due_reviews(
        &self,
        user_id: uuid::Uuid,
        limit: usize,
    ) -> Result<serde_json::Value, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let now = Utc::now();
        let track = Self::active_track(&user);
        let mut cards: Vec<(chrono::DateTime<Utc>, ConceptDef, ConceptProgress)> = Vec::new();

        for def in CATALOG {
            if track
                .as_ref()
                .is_some_and(|t| def.concept.track != t.as_str())
            {
                continue;
            }
            let progress = Self::progress_of(&user, def.concept.id);
            if progress.state == KnowledgeState::NotStarted || progress.interval_minutes <= 0 {
                continue;
            }
            let Some(last) = progress.last_reviewed else {
                continue;
            };
            let next_review = last + chrono::Duration::minutes(progress.interval_minutes);
            if next_review <= now {
                cards.push((next_review, def.clone(), progress));
            }
        }
        cards.sort_by_key(|c| c.0);
        cards.truncate(limit.clamp(1, 100));

        let items: Vec<serde_json::Value> = cards
            .into_iter()
            .map(|(next_review, def, progress)| {
                serde_json::json!({
                    "concept": def.concept,
                    "question": def.question,
                    "state": progress.state,
                    "interval_minutes": progress.interval_minutes,
                    "ease_factor": progress.ease_factor,
                    "repetitions": progress.repetitions,
                    "due_at": next_review.to_rfc3339(),
                    "overdue_days": (now - next_review).num_days().max(0),
                })
            })
            .collect();

        Ok(serde_json::json!({ "reviews": items, "count": items.len() }))
    }

    /// Review cards scheduled in the next `days` days.
    pub async fn upcoming_reviews(
        &self,
        user_id: uuid::Uuid,
        days: i64,
        limit: usize,
    ) -> Result<serde_json::Value, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let now = Utc::now();
        let cutoff = now + chrono::Duration::days(days.clamp(1, 365));
        let track = Self::active_track(&user);
        let mut cards: Vec<(chrono::DateTime<Utc>, ConceptDef, ConceptProgress)> = Vec::new();

        for def in CATALOG {
            if track
                .as_ref()
                .is_some_and(|t| def.concept.track != t.as_str())
            {
                continue;
            }
            let progress = Self::progress_of(&user, def.concept.id);
            if matches!(
                progress.state,
                KnowledgeState::NotStarted | KnowledgeState::Introduced
            ) {
                continue;
            }
            let Some(last) = progress.last_reviewed else {
                continue;
            };
            let next_review = last + chrono::Duration::minutes(progress.interval_minutes.max(10));
            if next_review <= cutoff {
                cards.push((next_review, def.clone(), progress));
            }
        }
        cards.sort_by_key(|c| c.0);
        cards.truncate(limit.clamp(1, 100));

        let items: Vec<serde_json::Value> = cards
            .into_iter()
            .map(|(next_review, def, progress)| {
                serde_json::json!({
                    "concept": def.concept,
                    "question": def.question,
                    "state": progress.state,
                    "interval_minutes": progress.interval_minutes,
                    "ease_factor": progress.ease_factor,
                    "repetitions": progress.repetitions,
                    "due_at": next_review.to_rfc3339(),
                    "is_due": next_review <= now,
                })
            })
            .collect();

        Ok(serde_json::json!({ "reviews": items, "count": items.len() }))
    }

    /// Learning analytics: mastery, pass rate, streak, weak concepts, activity.
    pub async fn analytics(&self, user_id: uuid::Uuid) -> Result<serde_json::Value, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let track = Self::active_track(&user);
        let concepts: Vec<Concept> = Self::all_concepts()
            .into_iter()
            .filter(|c| track.as_ref().is_none_or(|t| c.track == t.as_str()))
            .collect();
        let rows = self.repo.list_concept_progress(user_id).await?;
        let attempts = self.repo.list_attempts(user_id, 2000).await?;
        let summary = analytics::build(&concepts, &rows, &attempts);
        Ok(serde_json::to_value(summary).unwrap_or(serde_json::Value::Null))
    }

    /// Knowledge graph snapshot for the learner's progress.
    pub async fn knowledge_graph(
        &self,
        user_id: uuid::Uuid,
    ) -> Result<serde_json::Value, EngineError> {
        let rows = self.repo.list_concept_progress(user_id).await?;
        let progress = analytics::progress_map(&rows);
        let concepts = Self::all_concepts();
        let (nodes, edges) = graph::snapshot(&concepts, &progress);
        Ok(serde_json::json!({ "nodes": nodes, "edges": edges }))
    }

    /// Optimal prerequisite path toward a target concept.
    pub async fn learning_path(
        &self,
        user_id: uuid::Uuid,
        target: &str,
    ) -> Result<serde_json::Value, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let mastered: std::collections::HashSet<String> = user
            .concepts
            .iter()
            .filter(|(_, p)| p.state == KnowledgeState::Mastered)
            .map(|(id, _)| id.clone())
            .collect();
        let concepts = Self::all_concepts();
        let path = graph::learning_path(&concepts, &mastered, target)
            .ok_or_else(|| EngineError::NotFound(format!("concept '{target}' not found")))?;
        Ok(serde_json::json!({ "target": target, "path": path }))
    }

    fn grade(def: &ConceptDef, answer: &str) -> (u32, bool) {
        let haystack = answer.to_lowercase();
        let total = def.keywords.len() as u32;
        if total == 0 {
            return (0, false);
        }
        let matched = def
            .keywords
            .iter()
            .filter(|kw| haystack.contains(**kw))
            .count() as u32;
        let score = matched * 100 / total;
        (score, score >= PASS_SCORE)
    }

    fn next_state(
        current: KnowledgeState,
        passes: u32,
        best_score: u32,
        passed: bool,
    ) -> KnowledgeState {
        if passed {
            if passes >= MASTERY_PASSES && best_score >= MASTERY_MIN_BEST {
                KnowledgeState::Mastered
            } else {
                KnowledgeState::Tentative
            }
        } else if current == KnowledgeState::Mastered {
            KnowledgeState::NeedsReview
        } else {
            KnowledgeState::Practicing
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_has_a_valid_prerequisite_chain() {
        let ids: Vec<_> = CATALOG.iter().map(|d| d.concept.id).collect();
        for def in CATALOG {
            for pre in def.concept.prerequisites {
                assert!(ids.contains(pre), "prerequisite {pre} must exist");
                let pre_pos = ids.iter().position(|x| x == pre).unwrap();
                let pos = ids.iter().position(|x| x == &def.concept.id).unwrap();
                assert!(pre_pos < pos, "prerequisite must come earlier");
            }
            assert!(!def.keywords.is_empty());
            assert!(!def.question.is_empty());
        }
    }

    #[test]
    fn grading_is_deterministic_keyword_coverage() {
        let def = LearningEngine::find("internet-http").unwrap();
        let (good, _) = LearningEngine::grade(
            def,
            "DNS meneruskan browser ke server lalu HTTP request dan response, HTTPS mengamankan.",
        );
        let (bad, _) = LearningEngine::grade(def, "tidak tahu sama sekali");
        assert!(good >= PASS_SCORE, "good answer scored {good}");
        assert_eq!(bad, 0);
    }

    #[test]
    fn mastery_requires_two_passes_and_a_strong_best_score() {
        let first = LearningEngine::next_state(KnowledgeState::NotStarted, 1, 96, true);
        assert_eq!(first, KnowledgeState::Tentative);
        let second = LearningEngine::next_state(first, 2, 96, true);
        assert_eq!(second, KnowledgeState::Mastered);
        let lapsed = LearningEngine::next_state(second, 2, 96, false);
        assert_eq!(lapsed, KnowledgeState::NeedsReview);
    }

    #[test]
    fn every_roadmap_topic_has_active_recall_concept() {
        let mut count = 0usize;
        for track in TRACKS {
            for chapter in track.chapters {
                for topic in chapter.topics {
                    count += 1;
                    assert!(
                        LearningEngine::graded_topic(chapter, topic).is_some(),
                        "topic {} has no Active Recall concept",
                        topic.id
                    );
                }
            }
        }
        assert_eq!(count, 218);
        assert!(CATALOG.len() >= 218);
    }

    #[test]
    fn code_grading_requires_all_elements_and_minimum_length() {
        let exercise = crate::exercises::find_code_exercise("be-docker").expect("exercise exists");
        let complete = format!(
            "{}
{}",
            exercise.keywords.join("\n"),
            "x".repeat(exercise.min_length + 10)
        );
        let (score, passed, matched, missing) = LearningEngine::grade_code(exercise, &complete);
        assert!(passed, "complete code should pass, score={score}");
        assert_eq!(score, 100);
        assert!(missing.is_empty());
        assert_eq!(matched.len(), exercise.keywords.len());

        let partial = exercise.keywords[0].to_string();
        let (score, passed, _, _) = LearningEngine::grade_code(exercise, &partial);
        assert!(!passed);
        assert!(score < PASS_SCORE);

        let short = exercise.keywords.join(" ");
        let (_, passed, _, _) = LearningEngine::grade_code(exercise, &short);
        assert!(!passed, "short code must fail even with keywords");
    }

    #[test]
    fn ai_collaboration_topics_have_no_code_practice() {
        for track in TRACKS {
            for chapter in track.chapters {
                for topic in chapter.topics {
                    let exercise = LearningEngine::code_exercise(track.id, topic.id);
                    let ai = crate::catalog::is_ai_collaboration(track.id, topic.id);
                    assert_eq!(
                        exercise.is_none(),
                        ai,
                        "code practice exclusion mismatch for {}",
                        topic.id
                    );
                }
            }
        }
    }

    #[test]
    fn code_progress_is_required_only_when_code_learning_is_on() {
        let track = &TRACKS[2];
        let chapter = &track.chapters[0];
        let topic = &chapter.topics[0];
        let concept_id = LearningEngine::graded_topic(chapter, topic).unwrap();
        let mut user = UserProgress {
            code_learning: true,
            ..Default::default()
        };
        user.concepts.insert(
            concept_id.to_string(),
            ConceptProgress {
                concept_id: concept_id.to_string(),
                state: KnowledgeState::Tentative,
                ..Default::default()
            },
        );
        assert!(!LearningEngine::topic_complete(
            &user, track, chapter, topic
        ));

        user.code_progress.insert(
            topic.id.to_string(),
            CodeProgress {
                topic_id: topic.id.to_string(),
                attempts: 1,
                passes: 1,
                best_score: 100,
                passed: true,
            },
        );
        assert!(LearningEngine::topic_complete(&user, track, chapter, topic));

        user.code_progress.clear();
        user.code_learning = false;
        assert!(LearningEngine::topic_complete(&user, track, chapter, topic));
    }

    #[test]
    fn graph_learning_path_orders_prerequisites() {
        let concepts = LearningEngine::all_concepts();
        let path = graph::learning_path(&concepts, &std::collections::HashSet::new(), "css-layout")
            .expect("target exists");
        assert_eq!(path.first().map(String::as_str), Some("internet-http"));
        assert_eq!(path.last().map(String::as_str), Some("css-layout"));
    }
}
