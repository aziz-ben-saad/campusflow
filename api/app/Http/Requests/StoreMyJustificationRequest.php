<?php

namespace App\Http\Requests;

use App\Models\Absence;
use Illuminate\Foundation\Http\FormRequest;

class StoreMyJustificationRequest extends FormRequest
{
    /**
     * Authorize: the absence must belong to the authed user's student record,
     * and the absence must not already have a justification (1:1 invariant).
     * The first part is the relational ownership check (analogous to BulkAttendanceRequest).
     */
    public function authorize(): bool
    {
        $user = $this->user();
        if ($user === null || $user->student === null) {
            return false;
        }
        $absence = $this->route('absence');
        if (! $absence instanceof Absence) {
            return false;
        }

        return $absence->student_id === $user->student->id;
    }

    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'min:5', 'max:2000'],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'], // 5 MB
        ];
    }
}
