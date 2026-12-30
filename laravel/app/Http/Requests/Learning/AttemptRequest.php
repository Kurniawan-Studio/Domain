<?php

namespace App\Http\Requests\Learning;

use Illuminate\Foundation\Http\FormRequest;

class AttemptRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'answer' => ['required', 'string', 'max:4000'],
        ];
    }

    public function messages(): array
    {
        return [
            'answer.required' => 'Jawaban wajib diisi',
            'answer.max' => 'Jawaban maksimal 4000 karakter',
        ];
    }
}