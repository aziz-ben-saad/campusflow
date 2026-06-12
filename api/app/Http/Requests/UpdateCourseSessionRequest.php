<?php

namespace App\Http\Requests;

use App\Models\CourseSession;
use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCourseSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        // If end_time is being updated without start_time, fall back to the model's
        // existing start_time so the `after:start_time` cross-field rule still works.
        if ($this->has('end_time') && ! $this->has('start_time')) {
            $session = $this->route('course_session');
            $model = $session instanceof CourseSession ? $session : CourseSession::find($session);
            if ($model) {
                $this->merge([
                    'start_time' => substr((string) $model->start_time, 0, 5),
                ]);
            }
        }
    }

    public function rules(): array
    {
        return [
            'subject_id' => ['sometimes', 'required', 'integer', 'exists:subjects,id'],
            'teacher_id' => [
                'sometimes',
                'required',
                'integer',
                'exists:users,id',
                $this->teacherRoleRule(),
            ],
            'class_group_id' => ['sometimes', 'required', 'integer', 'exists:class_groups,id'],
            'kind' => ['sometimes', 'string', 'in:course,td,tp,exam'],
            'session_date' => ['sometimes', 'required', 'date'],
            'start_time' => ['sometimes', 'required', 'date_format:H:i'],
            'end_time' => ['sometimes', 'required', 'date_format:H:i', 'after:start_time'],
            'room' => ['sometimes', 'nullable', 'string', 'max:50'],
        ];
    }

    protected function teacherRoleRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $user = User::find($value);
            if ($user === null) {
                return;
            }
            if (! $user->hasRole('teacher')) {
                $fail('The selected user must have the teacher role.');
            }
        };
    }
}
