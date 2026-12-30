<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement(<<<'SQL'
DO $$ BEGIN
    CREATE TYPE knowledge_state AS ENUM (
        'not_started', 'introduced', 'practicing', 'tentative', 'mastered', 'needs_review'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$
SQL);

        if (Schema::hasTable('user_concept_progress')) {
            return;
        }

        DB::statement(<<<'SQL'
CREATE TABLE user_concept_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    concept_id VARCHAR(100) NOT NULL,
    state knowledge_state NOT NULL DEFAULT 'not_started',
    attempts INTEGER NOT NULL DEFAULT 0,
    passes INTEGER NOT NULL DEFAULT 0,
    best_score INTEGER NOT NULL DEFAULT 0,
    last_evaluated_at TIMESTAMPTZ,
    interval_minutes BIGINT NOT NULL DEFAULT 0,
    ease_factor REAL NOT NULL DEFAULT 2.5,
    repetitions INTEGER NOT NULL DEFAULT 0,
    last_reviewed TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, concept_id)
)
SQL);
        DB::statement('CREATE INDEX IF NOT EXISTS idx_user_concept_progress_user_id ON user_concept_progress(user_id)');
    }

    public function down(): void
    {
        Schema::dropIfExists('user_concept_progress');
    }
};
