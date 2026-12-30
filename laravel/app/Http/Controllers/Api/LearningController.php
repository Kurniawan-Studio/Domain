<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Learning\AttemptRequest;
use App\Http\Requests\Learning\GoalRequest;
use App\Http\Requests\Learning\SelectTrackRequest;
use App\Services\LearningEngine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class LearningController extends Controller
{
    protected LearningEngine $engine;

    public function __construct(LearningEngine $engine)
    {
        $this->engine = $engine;
    }

    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'domain-api-laravel',
            'version' => '1.0.0',
            'persistence' => 'postgresql',
        ]);
    }

    public function listTracks(): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $tracks = $this->engine->listTracks($user);
        return response()->json(['tracks' => $tracks]);
    }

    public function getTrack(string $track): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $detail = $this->engine->getTrack($user, $track);
        return $detail ? response()->json($detail) : response()->json(['error' => "Track '{$track}' not found"], 404);
    }

    public function getTopic(string $track, string $topic): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $detail = $this->engine->getTopic($user, $track, $topic);
        return $detail ? response()->json($detail) : response()->json(['error' => "Topic '{$topic}' not found or locked"], 404);
    }

    public function selectTrack(string $track, SelectTrackRequest $request): JsonResponse
    {
        $user = Auth::guard('api')->user();
        try {
            $summary = $this->engine->selectTrack($user, $track);
            return response()->json($summary);
        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 404);
        }
    }

    public function listConcepts(Request $request): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $trackFilter = $request->query('track');
        $concepts = $this->engine->listConcepts($user, $trackFilter);
        return response()->json(['concepts' => $concepts]);
    }

    public function getConcept(string $id): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $detail = $this->engine->getConcept($user, $id);
        return $detail ? response()->json($detail) : response()->json(['error' => "Concept '{$id}' not found"], 404);
    }

    public function introduceConcept(string $id): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $detail = $this->engine->introduceConcept($user, $id);
        return $detail ? response()->json($detail) : response()->json(['error' => "Concept '{$id}' not found"], 404);
    }

    public function submitAttempt(string $id, AttemptRequest $request): JsonResponse
    {
        $user = Auth::guard('api')->user();
        try {
            $outcome = $this->engine->submitAttempt($user, $id, $request->answer);
            return response()->json($outcome);
        } catch (\Exception $e) {
            $code = str_contains($e->getMessage(), 'not found') ? 404 : 400;
            return response()->json(['error' => $e->getMessage()], $code);
        }
    }

    public function setGoal(GoalRequest $request): JsonResponse
    {
        $user = Auth::guard('api')->user();
        try {
            $outcome = $this->engine->setGoal($user, $request->objective);
            return response()->json($outcome);
        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        }
    }

    public function getProgress(): JsonResponse
    {
        $user = Auth::guard('api')->user();
        $summary = $this->engine->getProgressSummary($user);
        return response()->json($summary);
    }
}