<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class BulkValidateJustificationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer', 'exists:justifications,id'],
            'status' => ['required', 'string', 'in:approved,rejected'],
            'validation_note' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
