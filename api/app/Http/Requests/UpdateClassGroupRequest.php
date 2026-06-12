<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateClassGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $group = $this->route('class_group');
        $groupId = is_object($group) ? $group->id : $group;
        $academicYearId = $this->input('academic_year_id')
            ?? (is_object($group) ? $group->academic_year_id : null);

        return [
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:32',
                Rule::unique('class_groups', 'name')
                    ->where('academic_year_id', $academicYearId)
                    ->ignore($groupId),
            ],
            'department_id' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'specialty_id' => ['sometimes', 'nullable', 'integer', 'exists:specialties,id'],
            'academic_year_id' => ['sometimes', 'required', 'integer', 'exists:academic_years,id'],
            'level_id' => ['sometimes', 'required', 'integer', 'exists:levels,id'],
            'capacity' => ['sometimes', 'required', 'integer', 'min:1', 'max:65535'],
        ];
    }
}
