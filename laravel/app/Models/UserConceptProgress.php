<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class UserConceptProgress extends Model
{
    protected $table = 'user_concept_progress';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'user_id',
        'concept_id',
        'state',
        'attempts',
        'passes',
        'best_score',
        'last_evaluated_at',
        'interval_minutes',
        'ease_factor',
        'repetitions',
        'last_reviewed',
    ];

    protected $casts = [
        'attempts' => 'integer',
        'passes' => 'integer',
        'best_score' => 'integer',
        'last_evaluated_at' => 'datetime',
        'interval_minutes' => 'integer',
        'ease_factor' => 'float',
        'repetitions' => 'integer',
        'last_reviewed' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (UserConceptProgress $model) {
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
