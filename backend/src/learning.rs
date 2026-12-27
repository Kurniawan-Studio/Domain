use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};

use crate::domain::{AttemptRecord, Concept, ConceptProgress, KnowledgeState};

/// A concept plus everything needed to grade an Active Recall attempt.
/// Keywords stay server-side: they are the rubric, not shown to the learner.
struct ConceptDef {
    concept: Concept,
    question: &'static str,
    keywords: &'static [&'static str],
}

const CATALOG: &[ConceptDef] = &[
    ConceptDef {
        concept: Concept {
            id: "internet-http",
            title: "Cara Kerja Internet & HTTP",
            objective: "Menjelaskan alur request-response, peran DNS, dan perbedaan HTTP vs HTTPS.",
            prerequisites: &[],
        },
        question: "Jelaskan dengan kata-katamu sendiri bagaimana browser meminta halaman web ke server: apa peran DNS, apa itu request/response HTTP, dan mengapa HTTPS lebih aman?",
        keywords: &[
            "dns", "request", "response", "http", "https", "server", "browser",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "html-semantic",
            title: "Struktur HTML Semantik",
            objective: "Menyusun halaman dengan tag semantik (header, nav, main, footer) dan form yang aksesibel.",
            prerequisites: &["internet-http"],
        },
        question: "Mengapa memakai tag semantik seperti <main> dan <nav> lebih baik daripada hanya <div>? Sebutkan juga peran atribut alt dan label pada form.",
        keywords: &[
            "semantik",
            "main",
            "nav",
            "div",
            "alt",
            "label",
            "aksesibel",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "css-layout",
            title: "CSS Layout & Responsive Design",
            objective: "Mengatur layout dengan flexbox/grid dan membuat tampilan responsif untuk HP dan desktop.",
            prerequisites: &["html-semantic"],
        },
        question: "Apa perbedaan flexbox dan grid? Bagaimana media query membuat layout menyesuaikan ukuran layar?",
        keywords: &[
            "flexbox",
            "grid",
            "media query",
            "responsif",
            "layout",
            "layar",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "js-dom",
            title: "JavaScript & DOM",
            objective: "Memilih elemen DOM, menangani event, dan mengubah halaman secara aman dari JavaScript.",
            prerequisites: &["css-layout"],
        },
        question: "Bagaimana cara JavaScript menanggapi klik pengguna? Jelaskan peran addEventListener dan mengapa textContent lebih aman daripada innerHTML untuk teks pengguna.",
        keywords: &[
            "dom",
            "event",
            "addeventlistener",
            "klik",
            "textcontent",
            "innerhtml",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "js-async",
            title: "Async JavaScript (Promise & fetch)",
            objective: "Memahami Promise, async/await, dan cara mengambil data JSON dari API tanpa memblokir halaman.",
            prerequisites: &["js-dom"],
        },
        question: "Apa itu Promise? Bagaimana async/await dan fetch bekerja untuk mengambil JSON dari server, dan apa yang terjadi bila jaringan gagal?",
        keywords: &["promise", "async", "await", "fetch", "json", "error"],
    },
    ConceptDef {
        concept: Concept {
            id: "http-api",
            title: "HTTP API & JSON",
            objective: "Merancang endpoint REST sederhana: method, status code, dan struktur JSON yang konsisten.",
            prerequisites: &["js-async"],
        },
        question: "Sebutkan fungsi GET, POST, PUT, dan DELETE, contoh status code sukses dan error, dan mengapa response API sebaiknya JSON yang konsisten?",
        keywords: &["get", "post", "put", "delete", "status", "json", "rest"],
    },
    ConceptDef {
        concept: Concept {
            id: "sql-basics",
            title: "SQL Dasar & Model Data",
            objective: "Menulis query SELECT/INSERT sederhana dan memahami tabel, relasi, dan kunci utama.",
            prerequisites: &["http-api"],
        },
        question: "Apa itu tabel dan primary key dalam database relasional? Tuliskan contoh query SELECT dengan WHERE dan jelaskan mengapa parameterized query mencegah SQL injection.",
        keywords: &[
            "tabel",
            "primary key",
            "select",
            "where",
            "relasi",
            "parameterized",
            "injection",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "git-ship",
            title: "Git & Deployment Dasar",
            objective: "Menggunakan Git untuk menyimpan perubahan dan memahami alur deploy dari push ke production.",
            prerequisites: &["sql-basics"],
        },
        question: "Jelaskan alur commit, push, dan deploy. Mengapa perubahan sebaiknya diuji dulu sebelum dirilis ke pengguna?",
        keywords: &["git", "commit", "push", "deploy", "uji", "production"],
    },
];

const PASS_SCORE: u32 = 60;
const MASTERY_PASSES: u32 = 2;
const MASTERY_MIN_BEST: u32 = 70;
const MAX_ANSWER_CHARS: usize = 4000;
const MAX_GOAL_CHARS: usize = 500;
const MAX_USER_ID_CHARS: usize = 64;

#[derive(Debug)]
pub enum EngineError {
    NotFound(String),
    Validation(String),
}

impl EngineError {
    pub fn message(&self) -> &str {
        match self {
            Self::NotFound(m) => m,
            Self::Validation(m) => m,
        }
    }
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
}

#[derive(Debug, Clone, Serialize)]
pub struct AttemptOutcome {
    pub record: AttemptRecord,
    pub state: KnowledgeState,
    pub passes: u32,
    pub best_score: u32,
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
    concepts: HashMap<String, ConceptProgress>,
    attempts: Vec<AttemptRecord>,
}

#[derive(Clone, Default)]
pub struct LearningEngine {
    users: Arc<Mutex<HashMap<String, UserProgress>>>,
}

impl LearningEngine {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn from_env() -> Self {
        Self::new()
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

    fn progress_of(user: &UserProgress, id: &str) -> ConceptProgress {
        user.concepts.get(id).cloned().unwrap_or_default()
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
        }
    }

    fn next_concept(user: &UserProgress) -> Option<Concept> {
        CATALOG
            .iter()
            .find(|def| {
                Self::progress_of(user, def.concept.id).state != KnowledgeState::Mastered
                    && Self::is_ready(user, def)
            })
            .map(|def| def.concept.clone())
    }

    pub fn list_concepts(&self, user_id: &str) -> Result<Vec<ConceptDetail>, EngineError> {
        let uid = sanitize_user(user_id)?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        Ok(CATALOG.iter().map(|d| Self::detail(&user, d)).collect())
    }

    pub fn get_concept(&self, user_id: &str, id: &str) -> Result<ConceptDetail, EngineError> {
        let uid = sanitize_user(user_id)?;
        let def = Self::find(id)?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        Ok(Self::detail(&user, def))
    }

    pub fn introduce(&self, user_id: &str, id: &str) -> Result<ConceptDetail, EngineError> {
        let uid = sanitize_user(user_id)?;
        let def = Self::find(id)?;
        let mut users = self.lock()?;
        let user = users.entry(uid).or_default();
        let entry = user.concepts.entry(id.to_string()).or_default();
        if entry.state == KnowledgeState::NotStarted {
            entry.state = KnowledgeState::Introduced;
        }
        Ok(Self::detail(user, def))
    }

    pub fn set_goal(&self, user_id: &str, objective: &str) -> Result<GoalOutcome, EngineError> {
        let uid = sanitize_user(user_id)?;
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
        let mut users = self.lock()?;
        let user = users.entry(uid).or_default();
        user.goal = Some(objective.to_string());
        Ok(GoalOutcome {
            objective: objective.to_string(),
            next: Self::next_concept(user),
        })
    }

    pub fn submit_attempt(
        &self,
        user_id: &str,
        id: &str,
        answer: &str,
    ) -> Result<AttemptOutcome, EngineError> {
        let uid = sanitize_user(user_id)?;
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

        let (score, passed) = grade(def, answer);
        let now = now_epoch_secs();

        let mut users = self.lock()?;
        let user = users.entry(uid).or_default();
        let entry = user.concepts.entry(id.to_string()).or_default();
        entry.attempts += 1;
        entry.best_score = entry.best_score.max(score);
        entry.last_evaluated_at = now;
        if passed {
            entry.passes += 1;
        }
        entry.state = next_state(entry.state, entry.passes, entry.best_score, passed);

        let record = AttemptRecord {
            concept_id: id.to_string(),
            question: def.question.to_string(),
            answer: answer.to_string(),
            score,
            passed,
            evaluated_at: now,
        };
        user.attempts.push(record.clone());

        Ok(AttemptOutcome {
            state: entry.state,
            passes: entry.passes,
            best_score: entry.best_score,
            next: Self::next_concept(user),
            record,
        })
    }

    pub fn progress_summary(&self, user_id: &str) -> Result<serde_json::Value, EngineError> {
        let uid = sanitize_user(user_id)?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        let mastered = CATALOG
            .iter()
            .filter(|d| Self::progress_of(&user, d.concept.id).state == KnowledgeState::Mastered)
            .count();
        Ok(serde_json::json!({
            "user_id": uid,
            "goal": user.goal,
            "total_concepts": CATALOG.len(),
            "mastered": mastered,
            "attempts": user.attempts.len(),
            "next": Self::next_concept(&user),
        }))
    }

    fn lock(
        &self,
    ) -> Result<std::sync::MutexGuard<'_, HashMap<String, UserProgress>>, EngineError> {
        self.users
            .lock()
            .map_err(|_| EngineError::Validation("engine unavailable".into()))
    }
}

fn sanitize_user(raw: &str) -> Result<String, EngineError> {
    let trimmed = raw.trim();
    let user = if trimmed.is_empty() {
        "local-user"
    } else {
        trimmed
    };
    if user.chars().count() > MAX_USER_ID_CHARS || user.chars().any(|c| c.is_control()) {
        return Err(EngineError::Validation("invalid user id".into()));
    }
    Ok(user.to_string())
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

/// Deterministic state transitions (docs/specs/learning-engine.md §4).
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

fn now_epoch_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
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
        let (good, _) = grade(
            def,
            "DNS meneruskan browser ke server lalu HTTP request dan response, HTTPS mengamankan.",
        );
        let (bad, _) = grade(def, "tidak tahu sama sekali");
        assert!(good >= PASS_SCORE, "good answer scored {good}");
        assert_eq!(bad, 0);
    }

    #[test]
    fn mastery_requires_two_passes_and_a_strong_best_score() {
        let engine = LearningEngine::new();
        let strong = "DNS request response HTTP HTTPS server browser";
        let first = engine
            .submit_attempt("u1", "internet-http", strong)
            .unwrap();
        assert_eq!(first.state, KnowledgeState::Tentative);
        let second = engine
            .submit_attempt("u1", "internet-http", strong)
            .unwrap();
        assert_eq!(second.state, KnowledgeState::Mastered);
        // Next ready concept becomes the second in the chain.
        assert_eq!(second.next.unwrap().id, "html-semantic");
    }

    #[test]
    fn weak_pass_stays_tentative_and_failure_drops_mastery_to_review() {
        let engine = LearningEngine::new();
        // 4/7 keywords ≈ 57% -> fail -> Practicing.
        let weak = engine
            .submit_attempt("u1", "internet-http", "dns request response http")
            .unwrap();
        assert_eq!(weak.state, KnowledgeState::Practicing);
        let strong = "dns request response http https server browser";
        engine
            .submit_attempt("u1", "internet-http", strong)
            .unwrap();
        let mastered = engine
            .submit_attempt("u1", "internet-http", strong)
            .unwrap();
        assert_eq!(mastered.state, KnowledgeState::Mastered);
        let dropped = engine
            .submit_attempt("u1", "internet-http", "ga tau")
            .unwrap();
        assert_eq!(dropped.state, KnowledgeState::NeedsReview);
    }

    #[test]
    fn goal_and_validation_errors() {
        let engine = LearningEngine::new();
        let goal = engine.set_goal("u1", "  jadi web developer  ").unwrap();
        assert_eq!(goal.next.unwrap().id, "internet-http");
        assert!(engine.set_goal("u1", "   ").is_err());
        assert!(engine.submit_attempt("u1", "internet-http", "   ").is_err());
        assert!(engine.submit_attempt("u1", "tidak-ada", "x").is_err());
        assert!(engine.get_concept("u1", "tidak-ada").is_err());
    }

    #[test]
    fn users_are_isolated() {
        let engine = LearningEngine::new();
        let strong = "dns request response http https server browser";
        engine
            .submit_attempt("alice", "internet-http", strong)
            .unwrap();
        let bob = engine.get_concept("bob", "internet-http").unwrap();
        assert_eq!(bob.attempts, 0);
        assert_eq!(bob.state, KnowledgeState::NotStarted);
    }
}
