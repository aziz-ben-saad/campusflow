<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLevelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $level = $this->route('level');
        $levelId = is_object($level) ? $level->id : $level;

        return [
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:16',
                Rule::unique('levels', 'name')->ignore($levelId),
            ],
            'rank' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:65535'],
        ];
    }
}
