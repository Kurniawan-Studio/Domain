<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LearningController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', [LearningController::class, 'health']);

    Route::middleware('throttle:auth')->group(function () {
        Route::post('/auth/login', [AuthController::class, 'login']);
        Route::post('/auth/register', [AuthController::class, 'register']);
        Route::post('/auth/refresh', [AuthController::class, 'refresh']);
    });

    Route::middleware('auth:api')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/auth/me', [AuthController::class, 'me']);

        Route::get('/tracks', [LearningController::class, 'listTracks']);
        Route::get('/tracks/{track}', [LearningController::class, 'getTrack']);
        Route::get('/tracks/{track}/topics/{topic}', [LearningController::class, 'getTopic']);
        Route::post('/tracks/{track}/select', [LearningController::class, 'selectTrack']);

        Route::get('/concepts', [LearningController::class, 'listConcepts']);
        Route::get('/concepts/{id}', [LearningController::class, 'getConcept']);
        Route::post('/concepts/{id}/introduce', [LearningController::class, 'introduceConcept']);
        Route::post('/concepts/{id}/attempts', [LearningController::class, 'submitAttempt']);

        Route::post('/goal', [LearningController::class, 'setGoal']);
        Route::get('/progress', [LearningController::class, 'getProgress']);

        Route::get('/reviews/due', [LearningController::class, 'dueReviews']);
        Route::get('/reviews/upcoming', [LearningController::class, 'upcomingReviews']);
        Route::get('/analytics', [LearningController::class, 'analytics']);
        Route::get('/graph', [LearningController::class, 'graph']);
        Route::get('/graph/path', [LearningController::class, 'graphPath']);
    });
});
