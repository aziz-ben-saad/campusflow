<?php

namespace App\Http\Requests;

use App\Models\CertificateRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMyCertificateRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['required', 'string', Rule::in(CertificateRequest::TYPES)],
            'reason' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
