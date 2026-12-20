-- Information-first social platform: Feed + Book library.
-- Additive only: existing editor tables (0001) are untouched.
-- Identity uses `owner_subject`-style TEXT subjects because the app has
-- no login system yet; swap to a real users FK when auth lands.

CREATE TABLE IF NOT EXISTS topics (
    slug TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    -- 0..1: how transparent/primary this source is.
    transparency NUMERIC(3,2) NOT NULL DEFAULT 0.50 CHECK (transparency >= 0 AND transparency <= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Quality/penalty signal columns are constrained to 0..1 to match the
-- Rust engine's normalized signals (see backend/src/recommendation).
CREATE TABLE IF NOT EXISTS posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_subject TEXT NOT NULL,
    author_name TEXT NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    topics TEXT[] NOT NULL DEFAULT '{}',
    content_type VARCHAR(24) NOT NULL DEFAULT 'article'
        CHECK (content_type IN ('article','tutorial','note','discussion','book')),
    completeness NUMERIC(3,2) NOT NULL CHECK (completeness >= 0 AND completeness <= 1),
    clarity NUMERIC(3,2) NOT NULL CHECK (clarity >= 0 AND clarity <= 1),
    usefulness NUMERIC(3,2) NOT NULL CHECK (usefulness >= 0 AND usefulness <= 1),
    learning_value NUMERIC(3,2) NOT NULL CHECK (learning_value >= 0 AND learning_value <= 1),
    evidence_quality NUMERIC(3,2) NOT NULL CHECK (evidence_quality >= 0 AND evidence_quality <= 1),
    source_transparency NUMERIC(3,2) NOT NULL CHECK (source_transparency >= 0 AND source_transparency <= 1),
    corrections_handled NUMERIC(3,2) NOT NULL CHECK (corrections_handled >= 0 AND corrections_handled <= 1),
    spam NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (spam >= 0 AND spam <= 1),
    duplicate NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (duplicate >= 0 AND duplicate <= 1),
    engagement_bait NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (engagement_bait >= 0 AND engagement_bait <= 1),
    misleading_headline NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (misleading_headline >= 0 AND misleading_headline <= 1),
    unsupported_claims NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (unsupported_claims >= 0 AND unsupported_claims <= 1),
    -- Transparency only: engagement counters never feed ranking quality.
    like_count BIGINT NOT NULL DEFAULT 0,
    save_count BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS posts_created_idx ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS posts_topics_gin_idx ON posts USING GIN (topics);

CREATE TABLE IF NOT EXISTS post_sources (
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL,
    PRIMARY KEY (post_id, source_id)
);

CREATE TABLE IF NOT EXISTS books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_subject TEXT NOT NULL,
    author_name TEXT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    topics TEXT[] NOT NULL DEFAULT '{}',
    chapters INTEGER NOT NULL DEFAULT 0 CHECK (chapters >= 0),
    completeness NUMERIC(3,2) NOT NULL CHECK (completeness >= 0 AND completeness <= 1),
    clarity NUMERIC(3,2) NOT NULL CHECK (clarity >= 0 AND clarity <= 1),
    usefulness NUMERIC(3,2) NOT NULL CHECK (usefulness >= 0 AND usefulness <= 1),
    learning_value NUMERIC(3,2) NOT NULL CHECK (learning_value >= 0 AND learning_value <= 1),
    evidence_quality NUMERIC(3,2) NOT NULL CHECK (evidence_quality >= 0 AND evidence_quality <= 1),
    source_transparency NUMERIC(3,2) NOT NULL CHECK (source_transparency >= 0 AND source_transparency <= 1),
    corrections_handled NUMERIC(3,2) NOT NULL CHECK (corrections_handled >= 0 AND corrections_handled <= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_subject TEXT NOT NULL,
    item_kind VARCHAR(8) NOT NULL CHECK (item_kind IN ('post','book')),
    item_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_subject, item_kind, item_id)
);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_subject TEXT PRIMARY KEY,
    -- topic slug -> interest weight 0..1 (JSONB object)
    topic_weights JSONB NOT NULL DEFAULT '{}'::jsonb,
    hidden_author_subjects TEXT[] NOT NULL DEFAULT '{}',
    not_interested_topics TEXT[] NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reading_progress (
    user_subject TEXT NOT NULL,
    book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (percent >= 0 AND percent <= 1),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_subject, book_id)
);

CREATE TABLE IF NOT EXISTS recommendation_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_subject TEXT NOT NULL,
    post_id UUID REFERENCES posts(id) ON DELETE SET NULL,
    kind VARCHAR(24) NOT NULL
        CHECK (kind IN ('save','hide','not_interested','hide_author')),
    topic TEXT,
    author_subject TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reco_feedback_user_idx
    ON recommendation_feedback (user_subject, created_at DESC);
