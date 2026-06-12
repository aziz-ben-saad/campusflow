<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSubjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $subject = $this->route('subject');
        $id = is_object($subject) ? $subject->id : $subject;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'code' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('subjects', 'code')->ignore($id)],
            'description' => ['sometimes', 'nullable', 'string'],
            'department_id' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'level_id' => ['sometimes', 'required', 'integer', 'exists:levels,id'],
        ];
    }
}
