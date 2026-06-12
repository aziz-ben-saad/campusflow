<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSpecialtyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('specialties', 'name')
                    ->where('department_id', $this->input('department_id')),
            ],
            'code' => ['required', 'string', 'max:32', 'unique:specialties,code'],
            'description' => ['nullable', 'string'],
        ];
    }
}
