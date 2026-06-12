<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCourseMaterialRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'class_group_id' => ['required', 'integer', 'exists:class_groups,id'],
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'period' => ['nullable', 'string', 'max:32'],
            'files' => ['required', 'array', 'min:1', 'max:10'],
            'files.*' => [
                'required',
                'file',
                'max:20480', // 20 MB per file
                'mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,txt,zip,rar,png,jpg,jpeg',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'files.required' => 'Veuillez joindre au moins un document.',
            'files.*.max' => 'Chaque fichier doit faire 20 Mo maximum.',
            'files.*.mimes' => 'Format non supporté. Utilisez PDF, Office, image ou archive.',
        ];
    }
}
