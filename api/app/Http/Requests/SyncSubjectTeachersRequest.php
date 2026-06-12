<?php

namespace App\Http\Requests;

use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class SyncSubjectTeachersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'teacher_ids' => ['present', 'array'],
            'teacher_ids.*' => ['integer', 'distinct', 'exists:users,id', $this->teacherRoleRule()],
        ];
    }

    /** Each id must point to a user holding the teacher role. */
    protected function teacherRoleRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $user = User::find($value);
            if ($user === null) {
                return; // exists rule will fail first
            }
            if (! $user->hasRole('teacher')) {
                $fail("L'utilisateur $value n'a pas le rôle enseignant.");
            }
        };
    }
}
