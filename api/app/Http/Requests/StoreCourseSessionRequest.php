<?php

namespace App\Http\Requests;

use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class StoreCourseSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'teacher_id' => [
                'required',
                'integer',
                'exists:users,id',
                $this->teacherRoleRule(),
            ],
            'class_group_id' => ['required', 'integer', 'exists:class_groups,id'],
            'kind' => ['sometimes', 'string', 'in:course,td,tp,exam'],
            'session_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'room' => ['nullable', 'string', 'max:50'],
        ];
    }

    protected function teacherRoleRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $user = User::find($value);
            if ($user === null) {
                return; // exists rule will fail first
            }
            if (! $user->hasRole('teacher')) {
                $fail('The selected user must have the teacher role.');
            }
        };
    }
}
