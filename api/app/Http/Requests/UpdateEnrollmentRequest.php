<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEnrollmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $enrollment = $this->route('enrollment');
        $enrollmentId = is_object($enrollment) ? $enrollment->id : $enrollment;
        $studentId = $this->input('student_id')
            ?? (is_object($enrollment) ? $enrollment->student_id : null);
        $academicYearId = $this->input('academic_year_id')
            ?? (is_object($enrollment) ? $enrollment->academic_year_id : null);

        return [
            'student_id' => [
                'sometimes',
                'required',
                'integer',
                'exists:students,id',
                Rule::unique('enrollments', 'student_id')
                    ->where('academic_year_id', $academicYearId)
                    ->ignore($enrollmentId),
            ],
            'academic_year_id' => ['sometimes', 'required', 'integer', 'exists:academic_years,id'],
            'department_id' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'specialty_id' => ['sometimes', 'nullable', 'integer', 'exists:specialties,id'],
            'class_group_id' => ['sometimes', 'nullable', 'integer', 'exists:class_groups,id'],
            'level_id' => ['sometimes', 'required', 'integer', 'exists:levels,id'],
            'status' => ['sometimes', 'nullable', 'string', 'in:enrolled,repeating,withdrawn,graduated'],
        ];
    }
}
