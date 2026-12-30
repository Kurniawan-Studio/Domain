-- Idempotent SM-2 upgrade for databases created before spaced repetition.
-- Safe to run repeatedly and safe on databases where 000000_all_tables.sql
-- was already applied manually in the Neon SQL Editor.
ALTER TABLE IF EXISTS user_concept_progress
    ADD COLUMN IF NOT EXISTS interval_minutes BIGINT NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS user_concept_progress
    ADD COLUMN IF NOT EXISTS ease_factor REAL NOT NULL DEFAULT 2.5;
ALTER TABLE IF EXISTS user_concept_progress
    ADD COLUMN IF NOT EXISTS repetitions INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS user_concept_progress
    ADD COLUMN IF NOT EXISTS last_reviewed TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_ucp_last_reviewed
    ON user_concept_progress(last_reviewed);
