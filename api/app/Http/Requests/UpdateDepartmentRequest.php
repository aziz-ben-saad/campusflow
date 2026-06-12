<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $department = $this->route('department');
        $departmentId = is_object($department) ? $department->id : $department;

        return [
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:120',
                Rule::unique('departments', 'name')->ignore($departmentId),
            ],
            'code' => [
                'sometimes',
                'required',
                'string',
                'max:16',
                Rule::unique('departments', 'code')->ignore($departmentId),
            ],
            'description' => ['sometimes', 'nullable', 'string'],
        ];
    }
}
