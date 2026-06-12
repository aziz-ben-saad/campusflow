<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreLevelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:16', 'unique:levels,name'],
            'rank' => ['nullable', 'integer', 'min:0', 'max:65535'],
        ];
    }
}
