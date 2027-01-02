-- Locked 10-minute level reassessment. Users who claim a higher level must
-- finish the timed assessment; the level is only raised by the server after
-- grading, never by a direct profile update.
CREATE TABLE IF NOT EXISTS level_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_level VARCHAR(50) NOT NULL,
    question_set_version INTEGER NOT NULL DEFAULT 1,
    answers JSONB NOT NULL DEFAULT '[]'::jsonb,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ends_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    score INTEGER,
    granted_level VARCHAR(50),
    passed BOOLEAN,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_level_assessments_user_id ON level_assessments(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_level_assessments_one_active
    ON level_assessments(user_id) WHERE completed_at IS NULL;
