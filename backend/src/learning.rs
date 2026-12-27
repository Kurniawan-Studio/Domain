use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};

use crate::catalog::{ChapterDef, TrackDef};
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
            track: "web",
            topic: Some("web-fund-browser"),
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
            track: "web",
            topic: Some("web-fund-html"),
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
            track: "web",
            topic: Some("web-fund-css"),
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
            track: "web",
            topic: Some("web-fund-js"),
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
            track: "web",
            topic: Some("web-fund-js"),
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
            track: "web",
            topic: Some("web-be-api"),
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
            track: "web",
            topic: Some("web-db-sql"),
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
            track: "web",
            topic: Some("web-ops-cicd"),
        },
        question: "Jelaskan alur commit, push, dan deploy. Mengapa perubahan sebaiknya diuji dulu sebelum dirilis ke pengguna?",
        keywords: &["git", "commit", "push", "deploy", "uji", "production"],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-browser-core",
            title: "Browser & Critical Rendering Path",
            objective: "Menjelaskan bagaimana browser mengubah HTML/CSS menjadi halaman yang terlihat (DOM, CSSOM, render).",
            prerequisites: &[],
            track: "frontend",
            topic: Some("fe-core-browser"),
        },
        question: "Jelaskan critical rendering path: bagaimana HTML dan CSS diproses browser menjadi DOM/CSSOM lalu tampil di layar? Mengapa CSS yang lambat bisa menunda tampilan?",
        keywords: &["dom", "cssom", "render", "parse", "layout", "paint"],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-html-seo",
            title: "HTML Semantik & SEO untuk Frontend",
            objective: "Menyusun struktur semantik dengan meta yang benar agar halaman terbaca mesin pencari dan pembaca layar.",
            prerequisites: &["fe-browser-core"],
            track: "frontend",
            topic: Some("fe-core-html"),
        },
        question: "Mengapa struktur HTML semantik dan meta tag penting untuk SEO dan aksesibilitas? Beri contoh struktur halaman yang baik.",
        keywords: &["semantik", "seo", "meta", "struktur", "aksesibilitas"],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-css-anim",
            title: "CSS Layout, Animasi & Responsif",
            objective: "Mengatur layout modern dengan transisi dan animasi yang halus di semua ukuran layar.",
            prerequisites: &["fe-html-seo"],
            track: "frontend",
            topic: Some("fe-core-css"),
        },
        question: "Apa perbedaan animasi keyframes dan transitions di CSS? Kapan memakai masing-masing dan bagaimana menjaga performa animasi?",
        keywords: &[
            "grid",
            "flexbox",
            "transisi",
            "keyframes",
            "animasi",
            "responsif",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-js-eventloop",
            title: "JavaScript Event Loop & Async",
            objective: "Memahami event loop, Promise, dan closure yang menjadi fondasi JavaScript modern.",
            prerequisites: &["fe-css-anim"],
            track: "frontend",
            topic: Some("fe-core-js"),
        },
        question: "Jelaskan cara kerja event loop: mengapa callback dan Promise asynchronous tidak memblokir halaman? Apa peran closure di dalamnya?",
        keywords: &[
            "event loop",
            "promise",
            "async",
            "callback",
            "closure",
            "dom",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-ts-types",
            title: "TypeScript: Generics & Type Safety",
            objective: "Memakai generics dan utility types agar komponen dan fungsi aman secara tipe.",
            prerequisites: &["fe-js-eventloop"],
            track: "frontend",
            topic: Some("fe-core-ts"),
        },
        question: "Apa itu generics di TypeScript dan mengapa penting? Beri contoh kapan utility types seperti Partial atau Record membuat kode lebih aman.",
        keywords: &[
            "generics",
            "interface",
            "type",
            "utility",
            "partial",
            "aman",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-a11y-wcag",
            title: "Aksesibilitas WCAG untuk Frontend",
            objective: "Menerapkan standar WCAG, ARIA, dan navigasi keyboard pada antarmuka.",
            prerequisites: &["fe-ts-types"],
            track: "frontend",
            topic: Some("fe-a11y-wcag"),
        },
        question: "Mengapa aksesibilitas penting di frontend? Jelaskan peran ARIA, fokus keyboard, dan standar WCAG dengan contoh nyata.",
        keywords: &[
            "wcag",
            "aria",
            "keyboard",
            "fokus",
            "screen reader",
            "kontras",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "fe-perf-vitals",
            title: "Core Web Vitals & Optimasi Performa",
            objective: "Mengukur dan memperbaiki LCP, INP, dan CLS dengan lazy loading dan optimasi aset.",
            prerequisites: &["fe-a11y-wcag"],
            track: "frontend",
            topic: Some("fe-perf-vitals"),
        },
        question: "Apa itu LCP, INP, dan CLS pada Core Web Vitals? Sebutkan cara praktis memperbaiki masing-masing metrik.",
        keywords: &["lcp", "inp", "cls", "vitals", "lazy", "optimasi"],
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
pub struct TrackSummary {
    pub id: &'static str,
    pub title: &'static str,
    pub subtitle: &'static str,
    pub chapters: u32,
    pub topics: u32,
    pub mastered_topics: u32,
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
    pub ready: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct TopicSummary {
    pub id: &'static str,
    pub title: &'static str,
    pub detail: &'static str,
    pub chapter_id: &'static str,
    pub chapter_number: u8,
    pub ready: bool,
    pub graded: bool,
    pub state: KnowledgeState,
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

    #[allow(dead_code)]
    fn find_in_track(track_id: &str, id: &str) -> Result<&'static ConceptDef, EngineError> {
        match Self::find(id) {
            Ok(def) if def.concept.track == track_id => Ok(def),
            _ => Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{track_id}'"
            ))),
        }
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

    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> bool {
        if chapter_idx == 0 {
            return true;
        }
        // A chapter opens once every earlier *graded* chapter's last graded
        // concept reaches Tentative/Mastered. Chapters without graded topics
        // never block progression.
        track.chapters[..chapter_idx]
            .iter()
            .filter(|c| c.topics.iter().any(|t| Self::graded_topic(c, t).is_some()))
            .all(|prev| {
                let last_topic = prev
                    .topics
                    .iter()
                    .rev()
                    .find(|t| Self::graded_topic(prev, t).is_some())
                    .expect("filtered above");
                let concept_id = Self::graded_topic(prev, last_topic).unwrap();
                matches!(
                    Self::progress_of(user, concept_id).state,
                    KnowledgeState::Tentative | KnowledgeState::Mastered
                )
            })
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

    fn topic_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
        topic_idx: usize,
    ) -> bool {
        if !Self::chapter_ready(user, track, chapter_idx) {
            return false;
        }
        let chapter = &track.chapters[chapter_idx];
        let topic = &chapter.topics[topic_idx];
        // Graded topic: ready once its concept prerequisites are satisfied
        // (or the learner already started it).
        if let Some(concept_id) = Self::graded_topic(chapter, topic) {
            let def = Self::find(concept_id).expect("catalog concept exists");
            let progress = Self::progress_of(user, concept_id);
            return progress.state != KnowledgeState::NotStarted || Self::is_ready(user, def);
        }
        // Ungraded topic: ready once every graded topic before it in this
        // chapter is ready/started, so the map opens progressively.
        chapter.topics[..topic_idx]
            .iter()
            .filter_map(|t| Self::graded_topic(chapter, t))
            .all(|cid| {
                let def = Self::find(cid).expect("catalog concept exists");
                Self::is_ready(user, def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted
            })
    }

    fn topic_state(user: &UserProgress, topic: &crate::catalog::TopicDef) -> KnowledgeState {
        match CATALOG.iter().find(|d| d.concept.topic == Some(topic.id)) {
            Some(def) => Self::progress_of(user, def.concept.id).state,
            None => KnowledgeState::NotStarted,
        }
    }

    fn active_track(user: &UserProgress) -> Option<&'static str> {
        user.track
            .as_deref()
            .and_then(|id| crate::catalog::find_track(id))
            .map(|t| t.id)
    }

    fn next_concept(user: &UserProgress) -> Option<Concept> {
        let track = Self::active_track(user);
        CATALOG
            .iter()
            .filter(|def| track.is_none_or(|t| def.concept.track == t))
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
        let track = Self::active_track(&user);
        Ok(CATALOG
            .iter()
            .filter(|d| track.is_none_or(|t| d.concept.track == t))
            .map(|d| Self::detail(&user, d))
            .collect())
    }

    pub fn list_tracks(&self, user_id: &str) -> Result<Vec<TrackSummary>, EngineError> {
        let uid = sanitize_user(user_id)?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        let selected = Self::active_track(&user);
        Ok(crate::catalog::TRACKS
            .iter()
            .map(|track| {
                let topics: u32 = track.chapters.iter().map(|c| c.topics.len() as u32).sum();
                let mastered_topics = track
                    .chapters
                    .iter()
                    .flat_map(|c| c.topics.iter())
                    .filter(|t| Self::topic_state(&user, t) == KnowledgeState::Mastered)
                    .count() as u32;
                let mastered_concepts = if selected == Some(track.id) {
                    CATALOG
                        .iter()
                        .filter(|d| d.concept.track == track.id)
                        .filter(|d| {
                            Self::progress_of(&user, d.concept.id).state == KnowledgeState::Mastered
                        })
                        .count() as u32
                } else {
                    0
                };
                TrackSummary {
                    id: track.id,
                    title: track.title,
                    subtitle: track.subtitle,
                    chapters: track.chapters.len() as u32,
                    topics,
                    mastered_topics,
                    mastered_concepts,
                    ready: selected.is_none() || selected == Some(track.id),
                    selected: selected == Some(track.id),
                }
            })
            .collect())
    }

    pub fn get_track(&self, user_id: &str, track_id: &str) -> Result<TrackDetail, EngineError> {
        let uid = sanitize_user(user_id)?;
        let track = crate::catalog::find_track(track_id)
            .ok_or_else(|| EngineError::NotFound(format!("track '{track_id}' not found")))?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        let selected = Self::active_track(&user);
        let mut chapters = Vec::new();
        let mut topics = Vec::new();
        for (ci, chapter) in track.chapters.iter().enumerate() {
            let ready = Self::chapter_ready(&user, track, ci);
            chapters.push(ChapterSummary {
                id: chapter.id,
                number: chapter.number,
                title: chapter.title,
                subtitle: chapter.subtitle,
                ready,
            });
            for (ti, topic) in chapter.topics.iter().enumerate() {
                topics.push(TopicSummary {
                    id: topic.id,
                    title: topic.title,
                    detail: topic.detail,
                    chapter_id: chapter.id,
                    chapter_number: chapter.number,
                    ready: Self::topic_ready(&user, track, ci, ti),
                    graded: Self::graded_topic(chapter, topic).is_some(),
                    state: Self::topic_state(&user, topic),
                });
            }
        }
        let summary = TrackSummary {
            id: track.id,
            title: track.title,
            subtitle: track.subtitle,
            chapters: track.chapters.len() as u32,
            topics: topics.len() as u32,
            mastered_topics: topics
                .iter()
                .filter(|t| t.state == KnowledgeState::Mastered)
                .count() as u32,
            mastered_concepts: CATALOG
                .iter()
                .filter(|d| d.concept.track == track.id)
                .filter(|d| {
                    Self::progress_of(&user, d.concept.id).state == KnowledgeState::Mastered
                })
                .count() as u32,
            ready: selected.is_none() || selected == Some(track.id),
            selected: selected == Some(track.id),
        };
        Ok(TrackDetail {
            track: summary,
            chapters,
            topics,
        })
    }

    pub fn get_topic(
        &self,
        user_id: &str,
        track_id: &str,
        topic_id: &str,
    ) -> Result<serde_json::Value, EngineError> {
        let uid = sanitize_user(user_id)?;
        let (track, chapter, topic) = crate::catalog::find_topic(topic_id)
            .filter(|(t, _, _)| t.id == track_id)
            .ok_or_else(|| EngineError::NotFound(format!("topic '{topic_id}' not found")))?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        let ci = track
            .chapters
            .iter()
            .position(|c| c.id == chapter.id)
            .unwrap();
        let ti = chapter
            .topics
            .iter()
            .position(|t| t.id == topic.id)
            .unwrap();
        if !Self::topic_ready(&user, track, ci, ti) {
            return Err(EngineError::NotFound(format!(
                "topic '{topic_id}' is locked"
            )));
        }
        let concept = CATALOG
            .iter()
            .find(|d| d.concept.topic == Some(topic.id))
            .map(|d| Self::detail(&user, d));
        Ok(serde_json::json!({
            "id": topic.id,
            "title": topic.title,
            "detail": topic.detail,
            "brief": topic.brief,
            "points": topic.points,
            "chapter_id": chapter.id,
            "chapter_number": chapter.number,
            "chapter_title": chapter.title,
            "state": Self::topic_state(&user, topic),
            "concept": concept,
        }))
    }

    pub fn select_track(&self, user_id: &str, track_id: &str) -> Result<TrackSummary, EngineError> {
        let uid = sanitize_user(user_id)?;
        let track = crate::catalog::find_track(track_id)
            .ok_or_else(|| EngineError::NotFound(format!("track '{track_id}' not found")))?;
        let mut users = self.lock()?;
        let user = users.entry(uid).or_default();
        user.track = Some(track_id.to_string());
        Ok(TrackSummary {
            id: track.id,
            title: track.title,
            subtitle: track.subtitle,
            chapters: track.chapters.len() as u32,
            topics: track.chapters.iter().map(|c| c.topics.len() as u32).sum(),
            mastered_topics: 0,
            mastered_concepts: 0,
            ready: true,
            selected: true,
        })
    }

    pub fn get_concept(&self, user_id: &str, id: &str) -> Result<ConceptDetail, EngineError> {
        let uid = sanitize_user(user_id)?;
        let def = Self::find(id)?;
        let users = self.lock()?;
        let user = users.get(&uid).cloned().unwrap_or_default();
        if let Some(active) = Self::active_track(&user)
            && def.concept.track != active
        {
            return Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{active}'"
            )));
        }
        Ok(Self::detail(&user, def))
    }

    pub fn introduce(&self, user_id: &str, id: &str) -> Result<ConceptDetail, EngineError> {
        let uid = sanitize_user(user_id)?;
        let def = Self::find(id)?;
        let mut users = self.lock()?;
        let user = users.entry(uid).or_default();
        if let Some(active) = Self::active_track(user)
            && def.concept.track != active
        {
            return Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{active}'"
            )));
        }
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
        if let Some(active) = Self::active_track(user)
            && def.concept.track != active
        {
            return Err(EngineError::NotFound(format!(
                "concept '{id}' not found in track '{active}'"
            )));
        }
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
        let active = Self::active_track(&user);
        let scoped: Vec<_> = CATALOG
            .iter()
            .filter(|d| active.is_none_or(|t| d.concept.track == t))
            .collect();
        let mastered = scoped
            .iter()
            .filter(|d| Self::progress_of(&user, d.concept.id).state == KnowledgeState::Mastered)
            .count();
        Ok(serde_json::json!({
            "user_id": uid,
            "goal": user.goal,
            "track": active,
            "total_concepts": scoped.len(),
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
    fn tracks_are_track_scoped_and_topics_gate_by_chapter() {
        let engine = LearningEngine::new();

        // No track selected: both tracks listed, none selected.
        let tracks = engine.list_tracks("u1").unwrap();
        assert_eq!(tracks.len(), 2);
        assert!(tracks.iter().all(|t| !t.selected));

        // Select frontend: web concepts become invisible.
        let sel = engine.select_track("u1", "frontend").unwrap();
        assert!(sel.selected);
        assert!(engine.get_concept("u1", "internet-http").is_err());
        assert!(
            engine
                .submit_attempt(
                    "u1",
                    "internet-http",
                    "dns request response http https server browser"
                )
                .is_err()
        );
        let concepts = engine.list_concepts("u1").unwrap();
        assert!(concepts.iter().all(|c| c.concept.track == "frontend"));

        // Topic gating: first frontend chapter topics are ready, later
        // chapters stay locked until the previous graded concept passes.
        let detail = engine.get_track("u1", "frontend").unwrap();
        let first = detail
            .topics
            .iter()
            .find(|t| t.id == "fe-core-browser")
            .unwrap();
        assert!(first.ready);
        let locked_topic = detail
            .topics
            .iter()
            .find(|t| t.id == "fe-fe-perf-vitals")
            .or_else(|| detail.topics.iter().find(|t| t.id == "fe-perf-vitals"))
            .unwrap();
        assert!(
            !locked_topic.ready,
            "later chapter must be locked initially"
        );
        assert!(
            engine
                .get_topic("u1", "frontend", "fe-perf-vitals")
                .is_err()
        );

        // Chapter 2 stays locked until the LAST graded concept of chapter 1
        // (fe-ts-types) reaches Tentative/Mastered. Master all five.
        let answers: [(&str, &str); 5] = [
            ("fe-browser-core", "dom cssom render parse layout paint"),
            ("fe-html-seo", "semantik seo meta struktur aksesibilitas"),
            (
                "fe-css-anim",
                "grid flexbox transisi keyframes animasi responsif",
            ),
            (
                "fe-js-eventloop",
                "event loop promise async callback closure dom",
            ),
            (
                "fe-ts-types",
                "generics interface type utility partial aman",
            ),
        ];
        for (concept_id, answer) in answers {
            engine.submit_attempt("u1", concept_id, answer).unwrap();
            let outcome = engine.submit_attempt("u1", concept_id, answer).unwrap();
            assert_eq!(outcome.state, KnowledgeState::Mastered, "{concept_id}");
        }
        let detail2 = engine.get_track("u1", "frontend").unwrap();
        let next_ch = detail2
            .topics
            .iter()
            .find(|t| t.id == "fe-core-html")
            .unwrap();
        assert!(next_ch.ready);
        assert!(engine.get_topic("u1", "frontend", "fe-core-html").is_ok());
    }

    #[test]
    fn web_track_keeps_existing_ids_working() {
        let engine = LearningEngine::new();
        engine.select_track("u1", "web").unwrap();
        let concepts = engine.list_concepts("u1").unwrap();
        assert_eq!(concepts.len(), 8);
        assert_eq!(concepts[0].concept.id, "internet-http");
        // Old flow test expectations still hold.
        let strong = "dns request response http https server browser";
        engine
            .submit_attempt("u1", "internet-http", strong)
            .unwrap();
        let mastered = engine
            .submit_attempt("u1", "internet-http", strong)
            .unwrap();
        assert_eq!(mastered.next.unwrap().id, "html-semantic");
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
