<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BulkAttendanceRequest;
use App\Http\Resources\AbsenceResource;
use App\Http\Resources\CourseSessionResource;
use App\Http\Resources\StudentResource;
use App\Models\Absence;
use App\Models\CourseSession;
use App\Models\Student;
use App\Notifications\AbsenceMarkedNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class AttendanceController extends Controller
{
    /**
     * Returns the session roster (students of the session's class group)
     * along with their existing absence record (or null).
     */
    public function show(Request $request, CourseSession $courseSession): JsonResponse
    {
        $this->ensureCanPointe($request, $courseSession);

        $courseSession->load(['subject', 'classGroup', 'teacher']);

        $students = Student::query()
            ->whereHas('enrollments', fn ($q) => $q->where('class_group_id', $courseSession->class_group_id))
            ->with('user')
            ->get()
            ->sortBy(fn (Student $s) => $s->user?->name ?? '')
            ->values();

        $absences = Absence::query()
            ->where('course_session_id', $courseSession->id)
            ->whereIn('student_id', $students->pluck('id'))
            ->with('justification')
            ->get()
            ->keyBy('student_id');

        $roster = $students->map(fn (Student $s) => [
            'student' => StudentResource::make($s),
            'absence' => $absences->get($s->id) ? AbsenceResource::make($absences->get($s->id)) : null,
        ]);

        return response()->json([
            'data' => [
                'session' => CourseSessionResource::make($courseSession),
                'roster' => $roster,
            ],
        ]);
    }

    /**
     * Bulk upsert: one (student_id, status) entry per row.
     * Idempotent — re-POSTing the same payload updates existing rows in-place.
     */
    public function bulkUpsert(BulkAttendanceRequest $request, CourseSession $courseSession): JsonResponse
    {
        $userId = $request->user()->id;
        $sessionId = $courseSession->id;

        // Snapshot of every existing row's prior status keyed by student_id —
        // used after the upsert to figure out which transitions actually moved
        // someone INTO 'absent' or 'late' (avoids re-spamming on idempotent re-saves).
        $studentIds = collect($request->input('absences'))->pluck('student_id')->map(fn ($v) => (int) $v);
        $priorStatuses = Absence::query()
            ->where('course_session_id', $sessionId)
            ->whereIn('student_id', $studentIds)
            ->pluck('status', 'student_id');

        $absences = DB::transaction(function () use ($request, $sessionId, $userId) {
            $rows = collect();
            foreach ($request->input('absences') as $entry) {
                $rows->push(Absence::updateOrCreate(
                    ['student_id' => (int) $entry['student_id'], 'course_session_id' => $sessionId],
                    ['status' => $entry['status'], 'created_by' => $userId],
                ));
            }

            return $rows;
        });

        // Fan-out: notify the student only on a transition INTO 'absent' or 'late'.
        // 'present' never notifies, and a no-op (same status) is a true no-op.
        $courseSession->loadMissing(['subject', 'classGroup']);
        foreach ($absences as $absence) {
            $newStatus = $absence->status;
            if ($newStatus !== 'absent' && $newStatus !== 'late') {
                continue;
            }
            $oldStatus = $priorStatuses[$absence->student_id] ?? null;
            if ($oldStatus === $newStatus) {
                continue; // re-save with same status, skip.
            }
            $studentUser = optional(Student::with('user')->find($absence->student_id))->user;
            if ($studentUser !== null) {
                $absence->setRelation('courseSession', $courseSession);
                Notification::send($studentUser, new AbsenceMarkedNotification($absence));
            }
        }

        return response()->json([
            'data' => AbsenceResource::collection($absences),
        ]);
    }

    private function ensureCanPointe(Request $request, CourseSession $courseSession): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        abort_unless(
            $user->hasRole('teacher') && $user->id === $courseSession->teacher_id,
            403,
            'Vous ne pouvez pointer que vos propres séances.',
        );
    }
}
