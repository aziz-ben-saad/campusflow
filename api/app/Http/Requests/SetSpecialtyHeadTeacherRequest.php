<?php

namespace App\Http\Requests;

use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class SetSpecialtyHeadTeacherRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // null is valid: it clears the responsable.
            'teacher_id' => ['present', 'nullable', 'integer', 'exists:users,id', $this->teacherRoleRule()],
        ];
    }

    protected function teacherRoleRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if ($value === null) {
                return;
            }
            $user = User::find($value);
            if ($user === null) {
                return; // exists rule will fail first
            }
            if (! $user->hasRole('teacher')) {
                $fail("L'utilisateur sélectionné n'a pas le rôle enseignant.");
            }
        };
    }
}
