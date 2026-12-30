<?php

namespace App\Http\Requests\Learning;

use Illuminate\Foundation\Http\FormRequest;

class GoalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'objective' => ['required', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'objective.required' => 'Tujuan belajar wajib diisi',
            'objective.max' => 'Tujuan belajar maksimal 500 karakter',
        ];
    }
}