use crate::catalog::{ChapterDef, TRACKS, TrackDef};
use crate::domain::{AttemptRecord, Concept, ConceptProgress, KnowledgeState, Quality};
use crate::persistence::PasswordResetTokenRow;
use crate::learning::spaced_repetition::Sm2Scheduler;
use crate::persistence::PostgresRepo;
use chrono::Utc;
use fastrand::usize;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use thiserror::Error;

pub mod analytics;
pub mod grading;
pub mod graph;
pub mod spaced_repetition;

/// A concept plus everything needed to grade an Active Recall attempt.
/// Keywords stay server-side: they are the rubric, not shown to the learner.
#[derive(Clone)]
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
    ConceptDef {
        concept: Concept {
            id: "be-c01-internet",
            title: "Cara Internet Bekerja & DNS",
            objective: "Menjelaskan alur browser ke server, peran DNS, dan perbedaan TCP dan UDP.",
            prerequisites: &[],
            track: "backend",
            topic: Some("be-internet-cara-kerja"),
        },
        question: "Jelaskan alur browser meminta halaman web: apa peran DNS, bagaimana TCP menjamin data sampai, dan kapan UDP dipilih?",
        keywords: &[
            "dns", "browser", "server", "tcp", "udp", "request", "response",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c02-terminal",
            title: "Terminal & File System Linux",
            objective: "Mengoperasikan terminal Linux sehari-hari termasuk permission dan SSH.",
            prerequisites: &["be-c01-internet"],
            track: "backend",
            topic: Some("be-terminal-linux"),
        },
        question: "Sebutkan perintah terminal penting untuk navigasi dan mengelola file, bagaimana permission bekerja, dan untuk apa SSH dipakai?",
        keywords: &["terminal", "linux", "file", "permission", "ssh", "perintah"],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c03-git",
            title: "Git & Kolaborasi Kode",
            objective: "Memakai Git dan pull request untuk berkolaborasi dengan aman.",
            prerequisites: &["be-c02-terminal"],
            track: "backend",
            topic: Some("be-git-basics"),
        },
        question: "Apa perbedaan branch dan merge? Mengapa pull request dan code review penting sebelum kode masuk ke main?",
        keywords: &["git", "branch", "merge", "commit", "pull request", "review"],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c04-languages",
            title: "Memilih Bahasa Backend",
            objective: "Membandingkan bahasa backend populer dan memilih sesuai kebutuhan proyek.",
            prerequisites: &["be-c03-git"],
            track: "backend",
            topic: Some("be-lang-node"),
        },
        question: "Bandingkan Node.js, Python, Go, dan Rust sebagai backend: sebutkan keunggulan masing-masing dan kapan memilihnya.",
        keywords: &["node", "python", "go", "rust", "backend", "bahasa"],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c05-sql",
            title: "PostgreSQL & SQL Lanjutan",
            objective: "Menulis query efisien dengan index, transaksi ACID, dan migrasi yang aman.",
            prerequisites: &["be-c04-languages"],
            track: "backend",
            topic: Some("be-sql-postgres"),
        },
        question: "Mengapa index mempercepat query? Jelaskan ACID dan bagaimana migrasi skema yang aman dilakukan tanpa downtime?",
        keywords: &[
            "index",
            "acid",
            "transaksi",
            "migrasi",
            "query",
            "postgresql",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c06-nosql",
            title: "NoSQL & Strategi Caching",
            objective: "Memilih Redis atau MongoDB dan menerapkan strategi cache yang tepat.",
            prerequisites: &["be-c05-sql"],
            track: "backend",
            topic: Some("be-nosql-redis"),
        },
        question: "Kapan Redis atau MongoDB lebih cocok daripada SQL? Jelaskan cache-aside dan kebijakan eviction.",
        keywords: &["redis", "mongodb", "cache", "eviction", "nosql", "ttl"],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c07-apis",
            title: "Desain API Modern",
            objective: "Merancang REST dan GraphQL, memakai webhook, dan menjaga kontrak API.",
            prerequisites: &["be-c06-nosql"],
            track: "backend",
            topic: Some("be-api-rest"),
        },
        question: "Apa beda REST dan GraphQL? Bagaimana webhook bekerja dengan retry yang idempotent?",
        keywords: &[
            "rest",
            "graphql",
            "api",
            "webhook",
            "idempotent",
            "protokol",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c08-security",
            title: "Autentikasi & Keamanan Backend",
            objective: "Menerapkan JWT, OAuth, hashing aman, dan pertahanan OWASP.",
            prerequisites: &["be-c07-apis"],
            track: "backend",
            topic: Some("be-auth-jwt-session"),
        },
        question: "Jelaskan alur JWT dan refresh token, mengapa password di-hash dengan Argon2, dan sebutkan tiga risiko OWASP beserta pertahanannya.",
        keywords: &["jwt", "oauth", "hashing", "argon2", "owasp", "keamanan"],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c09-testing",
            title: "Testing & Kualitas Kode",
            objective: "Bedakan unit, integration, dan e2e test serta praktik TDD.",
            prerequisites: &["be-c08-security"],
            track: "backend",
            topic: Some("be-test-unit"),
        },
        question: "Apa perbedaan unit test, integration test, dan e2e test? Bagaimana alur red-green-refactor pada TDD?",
        keywords: &[
            "unit test",
            "integration",
            "e2e",
            "tdd",
            "mocking",
            "coverage",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c10-devops",
            title: "Docker & CI/CD",
            objective: "Mengemas aplikasi dengan Docker multi-stage dan pipeline CI/CD.",
            prerequisites: &["be-c09-testing"],
            track: "backend",
            topic: Some("be-docker"),
        },
        question: "Mengapa multi-stage build membuat image lebih kecil? Apa isi pipeline CI/CD yang baik dari commit sampai deploy?",
        keywords: &[
            "docker",
            "container",
            "ci/cd",
            "pipeline",
            "image",
            "deploy",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c11-architecture",
            title: "System Design & Architecture",
            objective: "Merancang arsitektur dengan load balancing, gateway, dan pola yang terbukti.",
            prerequisites: &["be-c10-devops"],
            track: "backend",
            topic: Some("be-arch-monolith-micro"),
        },
        question: "Apa beda monolith dan microservices? Jelaskan peran load balancer, reverse proxy, dan api gateway.",
        keywords: &[
            "arsitektur",
            "microservices",
            "load balancing",
            "gateway",
            "proxy",
            "desain",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c12-cloud",
            title: "Cloud, Kubernetes & Serverless",
            objective: "Menjalankan beban kerja di cloud dengan Kubernetes dan serverless secara tepat.",
            prerequisites: &["be-c11-architecture"],
            track: "backend",
            topic: Some("be-cloud-providers"),
        },
        question: "Kapan memakai Kubernetes dan kapan serverless? Apa peran CDN dan infrastructure as code?",
        keywords: &[
            "cloud",
            "kubernetes",
            "serverless",
            "cdn",
            "terraform",
            "infrastruktur",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "be-c13-observability",
            title: "Observability & Scaling di Production",
            objective: "Mengamati dan menskalakan sistem dengan metrik, tracing, dan replikasi.",
            prerequisites: &["be-c12-cloud"],
            track: "backend",
            topic: Some("be-observability-logging"),
        },
        question: "Bedakan log, metrik, dan tracing. Kapan horizontal scaling dan sharding database diperlukan?",
        keywords: &[
            "observability",
            "monitoring",
            "tracing",
            "scaling",
            "sharding",
            "replikasi",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c01-foundations",
            title: "Fondasi Python & Matematika AI",
            objective: "Menguasai Python modern plus linear algebra, kalkulus, dan probabilitas untuk AI.",
            prerequisites: &[],
            track: "ai-engineering",
            topic: Some("ai-python"),
        },
        question: "Mengapa vektor dan matriks penting di AI? Jelaskan peran gradien dan teorema Bayes secara singkat.",
        keywords: &[
            "python",
            "vektor",
            "matriks",
            "gradien",
            "bayes",
            "probabilitas",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c02-data",
            title: "Data Engineering untuk AI",
            objective: "Membersihkan data dan membangun pipeline ETL yang andal.",
            prerequisites: &["ai-c01-foundations"],
            track: "ai-engineering",
            topic: Some("ai-pandas-polars"),
        },
        question: "Langkah apa saja dari data mentah menjadi dataset siap latih? Sebutkan peran cleaning, feature engineering, dan ETL.",
        keywords: &["data", "etl", "cleaning", "fitur", "pipeline", "pandas"],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c03-ml-dl",
            title: "Machine Learning & Deep Learning",
            objective: "Memahami supervised learning, neural network, dan arsitektur transformer.",
            prerequisites: &["ai-c02-data"],
            track: "ai-engineering",
            topic: Some("ai-sklearn"),
        },
        question: "Apa beda regresi dan klasifikasi? Bagaimana neural network belajar lewat backpropagation dan apa itu transformer?",
        keywords: &[
            "machine learning",
            "neural network",
            "backpropagation",
            "transformer",
            "model",
            "overfitting",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c04-llm",
            title: "LLM & Prompt Engineering",
            objective: "Bekerja efektif dengan LLM lewat prompting dan output terstruktur.",
            prerequisites: &["ai-c03-ml-dl"],
            track: "ai-engineering",
            topic: Some("ai-prompt-engineering"),
        },
        question: "Apa itu token dan context window? Bagaimana few-shot dan function calling membantu model menghasilkan jawaban yang bisa dipakai?",
        keywords: &[
            "llm",
            "prompt",
            "token",
            "few-shot",
            "function calling",
            "konteks",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c05-embeddings",
            title: "Embeddings & Vector Database",
            objective: "Memakai embedding dan similarity search untuk menemukan makna.",
            prerequisites: &["ai-c04-llm"],
            track: "ai-engineering",
            topic: Some("ai-embedding-models"),
        },
        question: "Apa itu embedding? Bagaimana cosine similarity dan indeks HNSW menemukan dokumen relevan?",
        keywords: &[
            "embedding",
            "vektor",
            "similarity",
            "cosine",
            "hnsw",
            "database",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c06-rag",
            title: "RAG & Knowledge Retrieval",
            objective: "Membangun RAG dengan hybrid search, reranking, dan sitasi.",
            prerequisites: &["ai-c05-embeddings"],
            track: "ai-engineering",
            topic: Some("ai-rag-naive-advanced"),
        },
        question: "Mengapa RAG dasar sering gagal? Bagaimana hybrid search BM25 dan reranker memperbaikinya?",
        keywords: &[
            "rag",
            "retrieval",
            "hybrid search",
            "bm25",
            "reranking",
            "grounding",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c07-agents",
            title: "AI Agents & Orkestrasi",
            objective: "Merancang agen dengan pola ReAct, tool use, dan MCP.",
            prerequisites: &["ai-c06-rag"],
            track: "ai-engineering",
            topic: Some("ai-agent-frameworks"),
        },
        question: "Jelaskan loop ReAct dan peran memory jangka panjang pada agen. Apa itu Model Context Protocol?",
        keywords: &["agen", "react", "tool", "memory", "mcp", "orkestrasi"],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c08-finetuning",
            title: "Fine-Tuning & Optimasi Model",
            objective: "Menyesuaikan model dengan LoRA dan mempercepat inferensi.",
            prerequisites: &["ai-c07-agents"],
            track: "ai-engineering",
            topic: Some("ai-peft-lora"),
        },
        question: "Kapan fine-tuning dibanding prompting? Jelaskan LoRA, kuantisasi, dan pemilihan inference engine.",
        keywords: &[
            "fine-tuning",
            "lora",
            "kuantisasi",
            "inference",
            "alignment",
            "model",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c09-ai-backend",
            title: "AI Backend & APIs",
            objective: "Menyajikan AI sebagai API dengan streaming, antrean, dan budget token.",
            prerequisites: &["ai-c08-finetuning"],
            track: "ai-engineering",
            topic: Some("ai-backend-frameworks"),
        },
        question: "Bagaimana streaming token bekerja? Mengapa antrean async dan rate limiting penting untuk API LLM?",
        keywords: &[
            "api",
            "streaming",
            "sse",
            "antrean",
            "celery",
            "rate limiting",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c10-safety",
            title: "Evaluasi, Safety & Guardrails",
            objective: "Mengukur kualitas LLM dan menangkal prompt injection.",
            prerequisites: &["ai-c09-ai-backend"],
            track: "ai-engineering",
            topic: Some("ai-llm-judge"),
        },
        question: "Bagaimana LLM-as-judge dan deteksi halusinasi bekerja? Apa beda guardrail dan prompt injection?",
        keywords: &[
            "evaluasi",
            "guardrail",
            "halusinasi",
            "prompt injection",
            "keamanan",
            "judge",
        ],
    },
    ConceptDef {
        concept: Concept {
            id: "ai-c11-llmops",
            title: "LLMOps & Skala Production",
            objective: "Mengoperasikan AI dengan GPU cloud, tracing, dan monitoring drift.",
            prerequisites: &["ai-c10-safety"],
            track: "ai-engineering",
            topic: Some("ai-containerization"),
        },
        question: "Apa itu LLMOps? Bagaimana tracing LLM, registry model, dan deteksi drift menjaga sistem AI di production?",
        keywords: &["llmops", "gpu", "tracing", "drift", "monitoring", "deploy"],
    },
];

const PASS_SCORE: u32 = 95;
const MASTERY_PASSES: u32 = 2;
const MASTERY_MIN_BEST: u32 = 95;
const MAX_ANSWER_CHARS: usize = 4000;
const MAX_GOAL_CHARS: usize = 500;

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
    viewed_topics: std::collections::HashSet<String>,
    concepts: std::collections::HashMap<String, ConceptProgress>,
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

    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {
        if chapter_idx == 0 {
            return Ok(true);
        }
        for prev in track.chapters[..chapter_idx]
            .iter()
            .filter(|c| c.topics.iter().any(|t| Self::graded_topic(c, t).is_some()))
        {
            let last_topic = prev
                .topics
                .iter()
                .rev()
                .find(|t| Self::graded_topic(prev, t).is_some())
                .ok_or_else(|| EngineError::Validation("chapter readiness logic error: filtered topic missing".into()))?;
            let concept_id = Self::graded_topic(prev, last_topic)
                .ok_or_else(|| EngineError::Validation("chapter readiness logic error: graded topic missing".into()))?;
            let state = Self::progress_of(user, concept_id).state;
            if !matches!(state, KnowledgeState::Tentative | KnowledgeState::Mastered) {
                return Ok(false);
            }
        }
        Ok(true)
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
    ) -> Result<bool, EngineError> {
        if !Self::chapter_ready(user, track, chapter_idx)? {
            return Ok(false);
        }
        let chapter = &track.chapters[chapter_idx];
        let topic = &chapter.topics[topic_idx];
        if let Some(concept_id) = Self::graded_topic(chapter, topic) {
            let def = Self::find(concept_id)?;
            let progress = Self::progress_of(user, concept_id);
            return Ok(progress.state != KnowledgeState::NotStarted || Self::is_ready(user, def));
        }
        chapter.topics[..topic_idx]
            .iter()
            .filter_map(|t| Self::graded_topic(chapter, t))
            .try_fold(true, |acc, cid| {
                let def = Self::find(cid)?;
                let ready = Self::is_ready(user, &def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted;
                Ok(acc && ready)
            })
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
        let track = Self::active_track(user);
        CATALOG
            .iter()
            .filter(|def| {
                track
                    .as_ref()
                    .is_none_or(|t| def.concept.track == t.as_str())
            })
            .find(|def| {
                Self::progress_of(user, def.concept.id).state != KnowledgeState::Mastered
                    && Self::is_ready(user, def)
            })
            .map(|def| def.concept.clone())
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

    pub async fn list_tracks(&self, user_id: uuid::Uuid) -> Result<Vec<TrackSummary>, EngineError> {
        let user = self.load_user_progress(user_id).await?;
        let selected = Self::active_track(&user);

        Ok(TRACKS
            .iter()
            .map(|track| {
                let topics: u32 = track.chapters.iter().map(|c| c.topics.len() as u32).sum();
                let mastered_topics = track
                    .chapters
                    .iter()
                    .flat_map(|c| c.topics.iter())
                    .filter(|t| Self::topic_state(&user, t) == KnowledgeState::Mastered)
                    .count() as u32;
                let mastered_concepts = if selected.as_deref() == Some(track.id) {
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
                    ready: selected.is_none() || selected.as_deref() == Some(track.id),
                    selected: selected.as_deref() == Some(track.id),
                }
            })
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
                    ready: Self::topic_ready(&user, track, ci, ti)?,
                    graded: Self::graded_topic(chapter, topic).is_some(),
                    state: Self::topic_state(&user, topic),
                });
            }
        }

        let mastered_topics = topics
            .iter()
            .filter(|t| t.state == KnowledgeState::Mastered)
            .count() as u32;
        let mastered_concepts = CATALOG
            .iter()
            .filter(|d| d.concept.track == track.id)
            .filter(|d| Self::progress_of(&user, d.concept.id).state == KnowledgeState::Mastered)
            .count() as u32;

        let summary = TrackSummary {
            id: track.id,
            title: track.title,
            subtitle: track.subtitle,
            chapters: track.chapters.len() as u32,
            topics: topics.len() as u32,
            mastered_topics,
            mastered_concepts,
            ready: selected.is_none() || selected.as_deref() == Some(track.id),
            selected: selected.as_deref() == Some(track.id),
        };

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
            "material_viewed": true,
            "concept": concept,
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

    /// Forgot password: generate 32-char reset code and send via email
    pub async fn forgot_password(
        &self,
        email: &str,
    ) -> Result<(), EngineError> {
        let user = self.repo.find_user_by_email(email).await?;
        if user.is_none() {
            // Don't reveal if email exists
            return Ok(());
        }
        let user = user.unwrap();
        
        // Generate 32-char reset code
        let code: String = (0..32).map(|_| {
            const CHARSET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
            let idx = usize(..CHARSET.len());
            CHARSET[idx] as char
        }).collect();
        
        // Hash the code for storage
        use sha2::{Sha256, Digest};
        let mut hasher = Sha256::new();
        hasher.update(code.as_bytes());
        let token_hash = format!("{:x}", hasher.finalize());
        
        // Expires in 1 hour
        let expires_at = Utc::now() + chrono::Duration::hours(1);
        
        // Store hash and code
        self.repo.create_password_reset_token(user.id, &token_hash, &code, expires_at).await?;
        
        // TODO: Send email with code
        // For now, log it (remove in production)
        eprintln!("Password reset code for {}: {}", email, code);
        
        Ok(())
    }

    /// Reset password with 32-char code
    pub async fn reset_password(
        &self,
        code: &str,
        new_password: &str,
    ) -> Result<(), EngineError> {
        // Hash the provided code
        use sha2::{Sha256, Digest};
        let mut hasher = Sha256::new();
        hasher.update(code.as_bytes());
        let token_hash = format!("{:x}", hasher.finalize());
        
        // Find valid token
        let token = self.repo.find_valid_password_reset_token(&token_hash).await?;
        let token = token.ok_or_else(|| EngineError::Validation("Kode reset tidak valid atau sudah kadaluarsa".into()))?;
        
        // Hash new password
        let password_hash = crate::security::hash_password(new_password);
        
        // Update user password
        self.repo.update_user_password(token.user_id, &password_hash).await?;
        
        // Mark token as used
        let token_hash = format!("{:x}", Sha256::digest(code.as_bytes()));
        self.repo.mark_password_reset_token_used(&token_hash).await?;
        
        Ok(())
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

        Ok(AttemptOutcome {
            state: entry.state,
            passes: entry.passes,
            best_score: entry.best_score,
            next: Self::next_concept(&user),
            record,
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

        Ok(serde_json::json!({
            "user_id": user_id.to_string(),
            "goal": user.goal,
            "track": active,
            "total_concepts": scoped.len(),
            "mastered": mastered,
            "attempts": attempts,
            "next": Self::next_concept(&user),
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
    fn graph_learning_path_orders_prerequisites() {
        let concepts = LearningEngine::all_concepts();
        let path = graph::learning_path(&concepts, &std::collections::HashSet::new(), "css-layout")
            .expect("target exists");
        assert_eq!(path.first().map(String::as_str), Some("internet-http"));
        assert_eq!(path.last().map(String::as_str), Some("css-layout"));
    }
}
