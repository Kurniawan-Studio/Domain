<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RefreshRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\RefreshToken;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Tymon\JWTAuth\Facades\JWTAuth;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', strtolower($request->email))->first();

        if (!$user || !Hash::check($request->password, $user->password_hash)) {
            return response()->json(['error' => 'Email atau kata sandi salah'], 401);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        // Keep at most 5 active refresh tokens per user.
        RefreshToken::where('user_id', $user->id)
            ->whereNull('revoked_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->get()
            ->slice(5)
            ->each(fn (RefreshToken $token) => $token->forceFill(['revoked_at' => now()])->save());

        $refreshToken = $this->issueRefreshToken($user);
        $accessToken = JWTAuth::fromUser($user);

        return $this->respondWithToken($accessToken, $refreshToken, $user);
    }

    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create([
            'name' => trim($request->name),
            'email' => strtolower($request->email),
            'password_hash' => Hash::make($request->password),
            'level' => 'beginner',
            'topics' => [],
        ]);

        $refreshToken = $this->issueRefreshToken($user);
        $accessToken = JWTAuth::fromUser($user);

        return $this->respondWithToken($accessToken, $refreshToken, $user, 201);
    }

    public function refresh(RefreshRequest $request): JsonResponse
    {
        $stored = RefreshToken::where('token', $request->refresh_token)
            ->whereNull('revoked_at')
            ->where('expires_at', '>', now())
            ->first();

        if (!$stored || !$stored->user) {
            return response()->json(['error' => 'Refresh token tidak valid atau kedaluwarsa'], 401);
        }

        $newRefreshToken = $this->generateRefreshToken();
        $stored->forceFill([
            'revoked_at' => now(),
            'replaced_by_token' => $newRefreshToken,
        ])->save();

        RefreshToken::create([
            'user_id' => $stored->user_id,
            'token' => $newRefreshToken,
            'expires_at' => now()->addDays(30),
        ]);

        $user = $stored->user;
        $accessToken = JWTAuth::fromUser($user);

        return $this->respondWithToken($accessToken, $newRefreshToken, $user);
    }

    public function logout(Request $request): JsonResponse
    {
        $refreshToken = $request->input('refresh_token');
        if ($refreshToken) {
            RefreshToken::where('token', $refreshToken)
                ->whereNull('revoked_at')
                ->update(['revoked_at' => now()]);
        }

        try {
            JWTAuth::parseToken()->invalidate();
        } catch (\Throwable) {
            // Stateless clients may have an already-expired token; logout is still a success.
        }

        return response()->json(null, 204);
    }

    public function me(): JsonResponse
    {
        $user = auth('api')->user();

        return response()->json([
            'id' => (string) $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'level' => $user->level,
            'topics' => $user->topics ?? [],
        ]);
    }

    protected function issueRefreshToken(User $user): string
    {
        $token = $this->generateRefreshToken();
        RefreshToken::create([
            'user_id' => $user->id,
            'token' => $token,
            'expires_at' => now()->addDays(30),
        ]);
        return $token;
    }

    protected function respondWithToken(string $token, string $refreshToken, User $user, int $status = 200): JsonResponse
    {
        return response()->json([
            'user' => [
                'id' => (string) $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'level' => $user->level,
                'topics' => $user->topics ?? [],
            ],
            'access_token' => $token,
            'refresh_token' => $refreshToken,
            'token_type' => 'bearer',
            'expires_in' => ((int) config('jwt.ttl', 15)) * 60,
        ], $status);
    }

    protected function generateRefreshToken(): string
    {
        return bin2hex(random_bytes(48));
    }
}
