<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $setting = $this->route('setting');
        $settingId = is_object($setting) ? $setting->id : $setting;

        return [
            'key' => [
                'sometimes',
                'required',
                'string',
                'max:64',
                Rule::unique('settings', 'key')->ignore($settingId),
            ],
            'value' => ['sometimes', 'nullable', 'string'],
        ];
    }
}
