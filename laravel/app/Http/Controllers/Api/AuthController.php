<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\RefreshRequest;
use App\Models\RefreshToken;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Tymon\JWTAuth\Facades\JWTAuth;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password');

        if (!$token = Auth::guard('api')->attempt($credentials)) {
            return response()->json(['error' => 'Email atau kata sandi salah'], 401);
        }

        $user = Auth::guard('api')->user();

        // Update last login
        $user->update(['last_login_at' => now()]);

        // Clean up old refresh tokens (keep last 5)
        $oldTokens = RefreshToken::where('user_id', $user->id)
            ->where('revoked_at', null)
            ->where('expires_at', '>', now())
            ->latest('created_at')
            ->skip(5)
            ->get();
        foreach ($oldTokens as $t) {
            $t->update(['revoked_at' => now()]);
        }

        // Generate new refresh token
        $refreshToken = $this->generateRefreshToken();
        RefreshToken::create([
            'user_id' => $user->id,
            'token' => $refreshToken,
            'expires_at' => now()->addDays(30),
        ]);

        return $this->respondWithToken($token, $refreshToken, $user);
    }

    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create([
            'name' => $request->name,
            'email' => strtolower($request->email),
            'password' => Hash::make($request->password),
            'level' => 'beginner',
        ]);

        $token = Auth::guard('api')->login($user);
        $refreshToken = $this->generateRefreshToken();

        RefreshToken::create([
            'user_id' => $user->id,
            'token' => $refreshToken,
            'expires_at' => now()->addDays(30),
        ]);

        return $this->respondWithToken($token, $refreshToken, $user, 201);
    }

    public function refresh(RefreshRequest $request): JsonResponse
    {
        $stored = RefreshToken::where('token', $request->refresh_token)
            ->where('revoked_at', null)
            ->where('expires_at', '>', now())
            ->first();

        if (!$stored) {
            return response()->json(['error' => 'Refresh token tidak valid atau kedaluwarsa'], 401);
        }

        // Rotate refresh token
        $stored->update([
            'revoked_at' => now(),
            'replaced_by_token' => $newRefreshToken = $this->generateRefreshToken(),
        ]);

        RefreshToken::create([
            'user_id' => $stored->user_id,
            'token' => $newRefreshToken,
            'expires_at' => now()->addDays(30),
        ]);

        $user = $stored->user;
        $token = Auth::guard('api')->login($user);

        return $this->respondWithToken($token, $newRefreshToken, $user);
    }

    public function logout(Request $request): JsonResponse
    {
        $refreshToken = $request->input('refresh_token');
        if ($refreshToken) {
            RefreshToken::where('token', $refreshToken)
                ->where('revoked_at', null)
                ->update(['revoked_at' => now()]);
        }

        Auth::guard('api')->logout();
        return response()->json(null, 204);
    }

    public function me(): JsonResponse
    {
        $user = Auth::guard('api')->user();
        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'level' => $user->level,
            'topics' => $user->topics ?? [],
        ]);
    }

    protected function respondWithToken(string $token, string $refreshToken, User $user, int $status = 200): JsonResponse
    {
        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'level' => $user->level,
                'topics' => $user->topics ?? [],
            ],
            'access_token' => $token,
            'refresh_token' => $refreshToken,
            'token_type' => 'bearer',
            'expires_in' => config('jwt.ttl') * 60,
        ], $status);
    }

    protected function generateRefreshToken(): string
    {
        return base64_encode(random_bytes(32)) . base64_encode(random_bytes(32));
    }
}