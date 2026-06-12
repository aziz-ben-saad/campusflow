<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $student = $this->route('student');
        $studentId = is_object($student) ? $student->id : $student;

        return [
            'student_number' => [
                'sometimes',
                'required',
                'string',
                'max:32',
                Rule::unique('students', 'student_number')->ignore($studentId),
            ],
            'cin' => [
                'sometimes',
                'nullable',
                'string',
                'max:20',
                Rule::unique('students', 'cin')->ignore($studentId),
            ],
            'birth_date' => ['sometimes', 'nullable', 'date', 'before:today'],
            'birth_place' => ['sometimes', 'nullable', 'string', 'max:120'],
            'address' => ['sometimes', 'nullable', 'string', 'max:200'],
            'gender' => ['sometimes', 'nullable', 'string', 'in:M,F,X'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
        ];
    }
}
