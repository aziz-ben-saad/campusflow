<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAcademicYearRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $year = $this->route('academic_year');
        $yearId = is_object($year) ? $year->id : $year;

        return [
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:16',
                Rule::unique('academic_years', 'name')->ignore($yearId),
            ],
            'starts_on' => ['sometimes', 'nullable', 'date'],
            'ends_on' => ['sometimes', 'nullable', 'date', 'after_or_equal:starts_on'],
        ];
    }
}
