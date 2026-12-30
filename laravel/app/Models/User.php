<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Tymon\JWTAuth\Contracts\JWTSubject;

class User extends Authenticatable implements JWTSubject
{
    use Notifiable;

    protected $table = 'users';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'name',
        'email',
        'password_hash',
        'level',
        'topics',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected $casts = [
        'topics' => 'array',
        'last_login_at' => 'datetime',
    ];

    protected $attributes = [
        'level' => 'beginner',
    ];

    protected static function booted(): void
    {
        static::creating(function (User $user) {
            if (empty($user->id)) {
                $user->id = (string) Str::uuid();
            }
        });
    }

    /**
     * The shared PostgreSQL schema stores the hash in `password_hash`.
     */
    public function getAuthPassword(): string
    {
        return $this->password_hash ?? '';
    }

    public function getAuthPasswordName(): string
    {
        return 'password_hash';
    }

    public function conceptProgress()
    {
        return $this->hasMany(UserConceptProgress::class);
    }

    public function attempts()
    {
        return $this->hasMany(UserAttempt::class);
    }

    public function goals()
    {
        return $this->hasMany(UserGoal::class);
    }

    public function tracks()
    {
        return $this->hasMany(UserTrack::class);
    }

    public function refreshTokens()
    {
        return $this->hasMany(RefreshToken::class);
    }

    public function getJWTIdentifier()
    {
        return (string) $this->getKey();
    }

    public function getJWTCustomClaims(): array
    {
        return [
            'name' => $this->name,
            'level' => $this->level,
            'topics' => $this->topics ?? [],
        ];
    }
}
