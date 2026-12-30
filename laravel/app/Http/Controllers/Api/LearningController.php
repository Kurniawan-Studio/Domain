<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Learning\AttemptRequest;
use App\Http\Requests\Learning\GoalRequest;
use App\Http\Requests\Learning\SelectTrackRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * Laravel owns auth/platform; the Rust core owns the learning engine.
 * These endpoints validate the Laravel JWT and transparently proxy to Rust.
 */
class LearningController extends Controller
{
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'domain-api-laravel',
            'version' => '1.0.0',
            'persistence' => 'postgresql',
        ]);
    }

    public function listTracks(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/tracks');
    }

    public function getTrack(Request $request, string $track): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/tracks/' . rawurlencode($track));
    }

    public function getTopic(Request $request, string $track, string $topic): JsonResponse
    {
        return $this->proxy(
            $request,
            'GET',
            '/api/v1/tracks/' . rawurlencode($track) . '/topics/' . rawurlencode($topic)
        );
    }

    public function selectTrack(SelectTrackRequest $request, string $track): JsonResponse
    {
        return $this->proxy(
            $request,
            'POST',
            '/api/v1/tracks/' . rawurlencode($track) . '/select',
            ['track' => $track]
        );
    }

    public function listConcepts(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/concepts');
    }

    public function getConcept(Request $request, string $id): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/concepts/' . rawurlencode($id));
    }

    public function introduceConcept(Request $request, string $id): JsonResponse
    {
        return $this->proxy($request, 'POST', '/api/v1/concepts/' . rawurlencode($id) . '/introduce');
    }

    public function submitAttempt(AttemptRequest $request, string $id): JsonResponse
    {
        return $this->proxy(
            $request,
            'POST',
            '/api/v1/concepts/' . rawurlencode($id) . '/attempts',
            ['answer' => $request->answer]
        );
    }

    public function setGoal(GoalRequest $request): JsonResponse
    {
        return $this->proxy($request, 'POST', '/api/v1/goal', ['objective' => $request->objective]);
    }

    public function getProgress(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/progress');
    }

    public function dueReviews(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/reviews/due');
    }

    public function upcomingReviews(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/reviews/upcoming');
    }

    public function analytics(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/analytics');
    }

    public function graph(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/graph');
    }

    public function graphPath(Request $request): JsonResponse
    {
        return $this->proxy($request, 'GET', '/api/v1/graph/path');
    }

    protected function proxy(Request $request, string $method, string $path, array $payload = []): JsonResponse
    {
        $baseUrl = rtrim((string) config('services.rust.url'), '/');
        if ($baseUrl === '') {
            return response()->json(['error' => 'Rust core API is not configured'], 503);
        }

        $client = Http::baseUrl($baseUrl)
            ->acceptJson()
            ->timeout(15)
            ->withToken((string) $request->bearerToken());

        $query = $request->getQueryString();

        try {
            /** @var Response $response */
            $response = $method === 'GET'
                ? $client->get($path . ($query ? '?' . $query : ''))
                : $client->post($path . ($query ? '?' . $query : ''), $payload);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Rust core API unavailable'], 503);
        }

        $decoded = $response->json();
        if ($decoded === null) {
            $decoded = ['error' => trim($response->body()) ?: 'Upstream error'];
        }

        return response()->json($decoded, $response->status());
    }
}
