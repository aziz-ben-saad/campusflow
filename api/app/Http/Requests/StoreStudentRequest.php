<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:191', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'student_number' => ['required', 'string', 'max:32', 'unique:students,student_number'],
            'cin' => ['required', 'string', 'max:20', 'unique:students,cin'],
            'birth_date' => ['required', 'date', 'before:today'],
            'birth_place' => ['required', 'string', 'max:120'],
            'address' => ['required', 'string', 'max:200'],
            'gender' => ['required', 'string', 'in:M,F,X'],
            'phone' => ['required', 'string', 'max:32'],
        ];
    }
}
