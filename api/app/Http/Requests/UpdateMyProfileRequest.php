<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UpdateMyProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'email', 'max:120', Rule::unique('users', 'email')->ignore($userId)],
            // Password change requires the current password — Laravel's `current_password` rule
            // validates against the authed user's hash. `confirmed` requires `password_confirmation` field.
            'current_password' => ['required_with:password', 'current_password'],
            'password' => ['sometimes', 'nullable', 'confirmed', Password::min(8)],
        ];
    }
}
