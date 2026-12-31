-- Material-first gate: a learner must have opened a topic's lesson
-- before the server accepts graded attempts for its concept.
CREATE TABLE IF NOT EXISTS user_topic_views (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, topic_id)
);
