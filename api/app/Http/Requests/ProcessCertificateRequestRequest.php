<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ProcessCertificateRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // 'ready' = approved and document is available; 'approved' = accepted but not yet ready.
            'status' => ['required', 'string', 'in:approved,rejected,ready'],
            'agent_note' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
