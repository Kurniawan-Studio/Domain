<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserAttempt extends Model
{
    use HasFactory;

    protected $table = 'user_attempts';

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

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}