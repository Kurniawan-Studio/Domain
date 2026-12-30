<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class UserAttempt extends Model
{
    protected $table = 'user_attempts';

    public $incrementing = false;

    protected $keyType = 'string';

    public const UPDATED_AT = null;

    protected $fillable = [
        'user_id',
        'concept_id',
        'question',
        'answer',
        'score',
        'passed',
        'evaluated_at',
    ];

    protected $casts = [
        'score' => 'integer',
        'passed' => 'boolean',
        'evaluated_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (UserAttempt $model) {
            if (empty($model->id)) {
                $model->id = (string) Str::uuid();
            }
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
