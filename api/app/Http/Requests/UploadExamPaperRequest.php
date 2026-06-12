<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UploadExamPaperRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * PDF only. No file-size cap at the validation layer — the practical limit
     * is `upload_max_filesize` / `post_max_size` in php.ini. The teacher uploads
     * the exam paper (le sujet) which the admin then prints physically.
     */
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'mimes:pdf'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.required' => 'Le fichier PDF est obligatoire.',
            'file.mimes' => 'Le fichier doit être un PDF.',
        ];
    }
}
