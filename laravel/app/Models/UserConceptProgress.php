<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserConceptProgress extends Model
{
    use HasFactory;

    protected $table = 'user_concept_progress';

    protected $fillable = [
        'user_id',
        'concept_id',
        'state',
        'attempts',
        'passes',
        'best_score',
        'last_evaluated_at',
    ];

    protected $casts = [
        'state' => 'string',
        'attempts' => 'integer',
        'passes' => 'integer',
        'best_score' => 'integer',
        'last_evaluated_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}