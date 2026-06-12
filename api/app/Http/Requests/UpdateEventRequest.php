<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        // Backfill starts_at from the model when only ends_at is sent so after_or_equal still works.
        $event = $this->route('event');
        if (! $event instanceof Event) {
            return;
        }
        if ($this->has('ends_at') && ! $this->has('starts_at')) {
            $this->merge(['starts_at' => $event->starts_at?->toIso8601String()]);
        }
    }

    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'description' => ['sometimes', 'required', 'string'],
            'location' => ['sometimes', 'nullable', 'string', 'max:200'],
            'starts_at' => ['sometimes', 'required', 'date'],
            'ends_at' => ['sometimes', 'nullable', 'date', 'after_or_equal:starts_at'],
            'capacity' => ['sometimes', 'required', 'integer', 'min:1', 'max:65535'],
            'published_at' => ['sometimes', 'nullable', 'date'],
        ];
    }
}
