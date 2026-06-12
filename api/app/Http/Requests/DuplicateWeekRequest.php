<?php

namespace App\Http\Requests;

use Carbon\Carbon;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class DuplicateWeekRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'source_week_start' => ['required', 'date', $this->mondayRule()],
            'target_weeks_start' => ['required', 'date', $this->mondayRule()],
            'target_weeks_end' => ['required', 'date', $this->mondayRule(), 'after_or_equal:target_weeks_start'],
            'class_group_id' => ['nullable', 'integer', 'exists:class_groups,id'],
        ];
    }

    /**
     * Validates that the value is an ISO date falling on a Monday.
     */
    protected function mondayRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            try {
                $d = Carbon::parse($value);
            } catch (\Throwable) {
                return; // the 'date' rule will fail first
            }
            if (! $d->isMonday()) {
                $fail('La date doit tomber un lundi (début de semaine ISO).');
            }
        };
    }
}
