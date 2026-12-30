<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Tymon\JWTAuth\Contracts\JWTSubject;

class User extends Authenticatable implements JWTSubject
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'users';

    protected $fillable = [
        'name',
        'email',
        'password',
        'level',
        'topics',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'topics' => 'array',
        'last_login_at' => 'datetime',
    ];

    protected $attributes = [
        'level' => 'beginner',
        'topics' => '[]',
    ];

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

    // JWTSubject implementation
    public function getJWTIdentifier()
    {
        return $this->getKey();
    }

    public function getJWTCustomClaims()
    {
        return [
            'name' => $this->name,
            'level' => $this->level,
            'topics' => $this->topics,
        ];
    }
}