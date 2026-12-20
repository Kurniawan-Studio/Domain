//! Demo dataset covering the evaluation scenarios from the spec:
//! relevant-but-quiet, viral-but-shallow, old-but-evergreen, repeated
//! author, new creator, unsupported claims, and a cold-start reader.
//! Used by the API demo endpoints and by the evaluation tests.

use std::collections::BTreeMap;

use super::model::{
    Author, Book, ContentType, PenaltySignals, Post, QualitySignals, SourceRef, UserProfile,
};

pub const DAY_MS: i64 = 86_400_000;

fn author(id: &str, name: &str, is_new: bool) -> Author {
    Author {
        id: id.to_string(),
        name: name.to_string(),
        is_new_creator: is_new,
    }
}

fn quality(
    completeness: f64,
    clarity: f64,
    usefulness: f64,
    learning: f64,
    evidence: f64,
    transparency: f64,
    corrections: f64,
) -> QualitySignals {
    QualitySignals {
        completeness,
        clarity,
        usefulness,
        learning_value: learning,
        evidence_quality: evidence,
        source_transparency: transparency,
        corrections_handled: corrections,
    }
}

fn sources(n: usize) -> Vec<SourceRef> {
    (0..n)
        .map(|i| SourceRef {
            title: format!("Reference {}", i + 1),
            url: format!("https://example.org/ref-{}", i + 1),
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
fn post(
    id: &str,
    author: Author,
    title: &str,
    topics: &[&str],
    content_type: ContentType,
    days_ago: i64,
    now_ms: i64,
    source_count: usize,
    quality: QualitySignals,
    penalties: PenaltySignals,
    like_count: u64,
) -> Post {
    Post {
        id: id.to_string(),
        author,
        title: title.to_string(),
        body: format!("{title}. A short, useful summary with checked claims."),
        topics: topics.iter().map(|t| t.to_string()).collect(),
        content_type,
        published_at_ms: now_ms - days_ago * DAY_MS,
        sources: sources(source_count),
        quality,
        penalties,
        like_count,
        save_count: 0,
    }
}

/// The scenario posts, relative to `now_ms` so demos/tests are stable.
pub fn demo_posts(now_ms: i64) -> Vec<Post> {
    vec![
        // Highly relevant, almost no likes. Must beat the viral post.
        post(
            "relevant-quiet-rust",
            author("budi", "Budi", false),
            "Ownership di Rust tanpa pusing: pola yang benar",
            &["rust"],
            ContentType::Tutorial,
            2,
            now_ms,
            2,
            quality(0.9, 0.9, 0.9, 0.9, 0.85, 0.9, 0.8),
            PenaltySignals::default(),
            3,
        ),
        // Viral, shallow, bait-y. Popularity must not rescue it.
        post(
            "viral-shallow",
            author("viral", "Viral Vibes", false),
            "KAMU WAJIB TAU!!! Rahasia yang disembunyikan semua orang?!",
            &["rust"],
            ContentType::Discussion,
            1,
            now_ms,
            0,
            quality(0.3, 0.4, 0.25, 0.15, 0.2, 0.1, 0.2),
            PenaltySignals {
                engagement_bait: 0.85,
                misleading_headline: 0.7,
                unsupported_claims: 0.6,
                ..Default::default()
            },
            100_000,
        ),
        // Old but evergreen and genuinely useful.
        post(
            "old-evergreen",
            author("sari", "Sari", false),
            "Panduan klasik: cara membaca paper riset dengan cepat",
            &["study"],
            ContentType::Tutorial,
            400,
            now_ms,
            3,
            quality(0.95, 0.9, 0.95, 0.95, 0.9, 0.95, 0.9),
            PenaltySignals::default(),
            50,
        ),
        // Three posts from one author on one topic (diversity test).
        post(
            "repeat-1",
            author("tono", "Tono", false),
            "Tips Rust #1: naming yang rapi",
            &["rust"],
            ContentType::Note,
            3,
            now_ms,
            1,
            quality(0.75, 0.8, 0.7, 0.6, 0.6, 0.6, 0.5),
            PenaltySignals::default(),
            20,
        ),
        post(
            "repeat-2",
            author("tono", "Tono", false),
            "Tips Rust #2: error handling",
            &["rust"],
            ContentType::Note,
            2,
            now_ms,
            1,
            quality(0.75, 0.8, 0.7, 0.6, 0.6, 0.6, 0.5),
            PenaltySignals::default(),
            25,
        ),
        post(
            "repeat-3",
            author("tono", "Tono", false),
            "Tips Rust #3: testing kecil-kecilan",
            &["rust"],
            ContentType::Note,
            1,
            now_ms,
            1,
            quality(0.75, 0.8, 0.7, 0.6, 0.6, 0.6, 0.5),
            PenaltySignals::default(),
            30,
        ),
        // New creator with valuable, sourced work.
        post(
            "new-creator-gem",
            author("dewi", "Dewi (baru)", true),
            "Fotosintesis dijelaskan dengan analogi dapur",
            &["biology"],
            ContentType::Article,
            1,
            now_ms,
            2,
            quality(0.85, 0.9, 0.8, 0.85, 0.8, 0.85, 0.7),
            PenaltySignals::default(),
            0,
        ),
        // Factual claims with no sources at all.
        post(
            "unsupported-claims",
            author("klaim", "Klaim Cepat", false),
            "Kopi menghilangkan semua racun dalam 1 jam, kata penelitian",
            &["biology"],
            ContentType::Article,
            1,
            now_ms,
            0,
            quality(0.5, 0.6, 0.5, 0.4, 0.15, 0.1, 0.3),
            PenaltySignals {
                unsupported_claims: 0.9,
                ..Default::default()
            },
            500,
        ),
        // A different topic with solid quality (diversity anchor).
        post(
            "science-diverse",
            author("rina", "Rina", false),
            "Kenapa langit terlihat biru, versi 5 menit",
            &["science"],
            ContentType::Article,
            4,
            now_ms,
            2,
            quality(0.8, 0.85, 0.8, 0.75, 0.75, 0.8, 0.7),
            PenaltySignals::default(),
            40,
        ),
        // Blatant spam: must be excluded entirely.
        post(
            "spam-post",
            author("spammy", "PromoMan", false),
            "BELI SEKARANG diskon 99% klik di sini",
            &["rust"],
            ContentType::Note,
            0,
            now_ms,
            0,
            quality(0.1, 0.2, 0.1, 0.05, 0.05, 0.05, 0.0),
            PenaltySignals {
                spam: 0.98,
                engagement_bait: 0.9,
                ..Default::default()
            },
            999,
        ),
    ]
}

pub fn demo_books(now_ms: i64) -> Vec<Book> {
    let make = |id: &str,
                title: &str,
                author: Author,
                topics: &[&str],
                chapters: u32,
                source_count: usize,
                quality: QualitySignals,
                days_ago: i64| Book {
        id: id.to_string(),
        title: title.to_string(),
        author,
        description: format!("{title} — buku belajar terstruktur bab per bab."),
        topics: topics.iter().map(|t| t.to_string()).collect(),
        chapters,
        sources: sources(source_count),
        quality,
        penalties: PenaltySignals::default(),
        published_at_ms: now_ms - days_ago * DAY_MS,
    };
    vec![
        make(
            "book-rust",
            "Belajar Rust dari Nol",
            author("budi", "Budi", false),
            &["rust"],
            24,
            3,
            quality(0.95, 0.9, 0.95, 0.95, 0.9, 0.95, 0.9),
            180,
        ),
        make(
            "book-study",
            "Cara Belajar yang Melekat",
            author("sari", "Sari", false),
            &["study"],
            12,
            2,
            quality(0.85, 0.9, 0.9, 0.9, 0.8, 0.85, 0.8),
            90,
        ),
        make(
            "book-science",
            "Sains Sehari-hari",
            author("rina", "Rina", false),
            &["science"],
            18,
            2,
            quality(0.8, 0.85, 0.85, 0.8, 0.75, 0.8, 0.75),
            365,
        ),
    ]
}

/// Demo reader profiles by name: `student` (default), `cold`, `researcher`.
pub fn demo_profile(name: &str) -> UserProfile {
    let mut topic_weights = BTreeMap::new();
    match name {
        "cold" => {}
        "researcher" => {
            topic_weights.insert("science".to_string(), 0.9);
            topic_weights.insert("biology".to_string(), 0.7);
            topic_weights.insert("study".to_string(), 0.5);
        }
        _ => {
            topic_weights.insert("rust".to_string(), 0.9);
            topic_weights.insert("study".to_string(), 0.7);
            topic_weights.insert("science".to_string(), 0.5);
            topic_weights.insert("biology".to_string(), 0.4);
        }
    }
    UserProfile {
        user_id: format!("demo-{name}"),
        topic_weights,
        ..Default::default()
    }
}
