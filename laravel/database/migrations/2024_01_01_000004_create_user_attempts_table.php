<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_attempts')) {
            return;
        }
        DB::statement(<<<'SQL'
CREATE TABLE user_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    concept_id VARCHAR(100) NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    score INTEGER NOT NULL,
    passed BOOLEAN NOT NULL,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)
SQL);
        DB::statement('CREATE INDEX IF NOT EXISTS idx_user_attempts_user_id ON user_attempts(user_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS idx_user_attempts_concept_id ON user_attempts(concept_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS idx_user_attempts_user_concept ON user_attempts(user_id, concept_id)');
    }

    public function down(): void
    {
        Schema::dropIfExists('user_attempts');
    }
};
