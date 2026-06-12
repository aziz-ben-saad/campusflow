<?php

namespace App\Http\Requests;

use App\Models\Absence;
use App\Models\CourseSession;
use App\Models\Enrollment;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

class BulkAttendanceRequest extends FormRequest
{
    /**
     * Authorize: admin/agent always, teacher only on their own sessions.
     * Route middleware already filters to role:admin|agent|teacher; this adds the
     * relational ownership check (a teacher can't pointe a colleague's session).
     */
    public function authorize(): bool
    {
        $user = $this->user();
        if ($user === null) {
            return false;
        }
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return true;
        }
        if ($user->hasRole('teacher')) {
            $session = $this->route('course_session');
            $sessionId = $session instanceof CourseSession ? $session->teacher_id : null;

            return $sessionId !== null && $sessionId === $user->id;
        }

        return false;
    }

    public function rules(): array
    {
        return [
            'absences' => ['required', 'array', 'min:1'],
            'absences.*.student_id' => ['required', 'integer', 'exists:students,id'],
            'absences.*.status' => ['required', 'string', 'in:'.implode(',', Absence::STATUSES)],
        ];
    }

    /**
     * Reject any student_id that is not enrolled in the session's class group.
     * One DB query for the whole payload — no N+1.
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $session = $this->route('course_session');
                if (! $session instanceof CourseSession) {
                    return;
                }

                $entries = $this->input('absences', []);
                if (! is_array($entries) || $entries === []) {
                    return;
                }

                $studentIds = collect($entries)
                    ->pluck('student_id')
                    ->filter(fn ($v) => is_numeric($v))
                    ->map(fn ($v) => (int) $v)
                    ->unique()
                    ->values()
                    ->all();

                if ($studentIds === []) {
                    return;
                }

                $enrolledIds = Enrollment::query()
                    ->where('class_group_id', $session->class_group_id)
                    ->whereIn('student_id', $studentIds)
                    ->pluck('student_id')
                    ->all();
                $enrolledSet = array_flip($enrolledIds);

                foreach ($entries as $i => $entry) {
                    if (! is_array($entry) || ! isset($entry['student_id']) || ! is_numeric($entry['student_id'])) {
                        continue;
                    }
                    if (! isset($enrolledSet[(int) $entry['student_id']])) {
                        $validator->errors()->add(
                            "absences.$i.student_id",
                            "L'étudiant n'appartient pas au groupe de la séance.",
                        );
                    }
                }
            },
        ];
    }
}
