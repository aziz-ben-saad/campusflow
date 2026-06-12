<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreClassGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => [
                'required',
                'string',
                'max:32',
                Rule::unique('class_groups', 'name')
                    ->where('academic_year_id', $this->input('academic_year_id')),
            ],
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'specialty_id' => ['nullable', 'integer', 'exists:specialties,id'],
            'academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'level_id' => ['required', 'integer', 'exists:levels,id'],
            'capacity' => ['required', 'integer', 'min:1', 'max:65535'],
        ];
    }
}
