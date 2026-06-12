<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSpecialtyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $specialty = $this->route('specialty');
        $specialtyId = is_object($specialty) ? $specialty->id : $specialty;
        $departmentId = $this->input('department_id')
            ?? (is_object($specialty) ? $specialty->department_id : null);

        return [
            'department_id' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:120',
                Rule::unique('specialties', 'name')
                    ->where('department_id', $departmentId)
                    ->ignore($specialtyId),
            ],
            'code' => [
                'sometimes',
                'required',
                'string',
                'max:32',
                Rule::unique('specialties', 'code')->ignore($specialtyId),
            ],
            'description' => ['sometimes', 'nullable', 'string'],
        ];
    }
}
