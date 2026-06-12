<?php

namespace App\Http\Requests;

use App\Models\Assignment;
use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;

class StoreAssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * For teacher callers, force `teacher_id` to themselves so they can't author
     * a devoir for someone else. Admin/agent retain the ability to assign any teacher.
     */
    protected function prepareForValidation(): void
    {
        $user = $this->user();
        if ($user && $user->hasRole('teacher') && ! $user->hasAnyRole(['admin', 'agent'])) {
            $this->merge(['teacher_id' => $user->id]);
        }
    }

    public function rules(): array
    {
        return [
            'subject_id' => ['required', 'integer', 'exists:subjects,id', $this->teacherTeachesSubjectRule()],
            'class_group_id' => ['required', 'integer', 'exists:class_groups,id'],
            'teacher_id' => [
                'required',
                'integer',
                'exists:users,id',
                $this->teacherRoleRule(),
            ],
            'title' => ['required', 'string', 'max:200'],
            'type' => ['required', 'string', 'in:'.implode(',', Assignment::TYPES)],
            'max_score' => ['required', 'numeric', 'min:0.01', 'max:999.99'],
            'due_date' => ['nullable', 'date'],
            'description' => ['nullable', 'string', 'max:5000'],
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

    /**
     * When the caller is a teacher (and not admin/agent), they must actually teach
     * the chosen subject — checked against the subject_teacher pivot.
     */
    protected function teacherTeachesSubjectRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $user = $this->user();
            if (! $user || ! $user->hasRole('teacher') || $user->hasAnyRole(['admin', 'agent'])) {
                return;
            }
            $teaches = DB::table('subject_teacher')
                ->where('subject_id', $value)
                ->where('teacher_id', $user->id)
                ->exists();
            if (! $teaches) {
                $fail("Vous n'enseignez pas cette matière.");
            }
        };
    }
}
