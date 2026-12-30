<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_concept_progress', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('user_id');
            $table->string('concept_id', 100);
            $table->string('state', 20)->default('not_started');
            $table->unsignedInteger('attempts')->default(0);
            $table->unsignedInteger('passes')->default(0);
            $table->unsignedInteger('best_score')->default(0);
            $table->timestamp('last_evaluated_at')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->unique(['user_id', 'concept_id']);
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_concept_progress');
    }
};