<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEnrollmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'student_id' => [
                'required',
                'integer',
                'exists:students,id',
                Rule::unique('enrollments', 'student_id')
                    ->where('academic_year_id', $this->input('academic_year_id')),
            ],
            'academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'specialty_id' => ['nullable', 'integer', 'exists:specialties,id'],
            'class_group_id' => ['nullable', 'integer', 'exists:class_groups,id'],
            'level_id' => ['required', 'integer', 'exists:levels,id'],
            'status' => ['nullable', 'string', 'in:enrolled,repeating,withdrawn,graduated'],
        ];
    }
}
