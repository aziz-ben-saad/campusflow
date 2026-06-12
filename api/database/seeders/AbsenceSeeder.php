<?php

namespace Database\Seeders;

use App\Models\Absence;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Database\Seeder;

class AbsenceSeeder extends Seeder
{
    /**
     * Seed realistic attendance for every PAST session × enrolled student in that session's class group.
     * Distribution: ~80% present, ~15% absent, ~5% late. Idempotent on (student_id, course_session_id).
     */
    public function run(): void
    {
        $teacher = User::role('teacher')->orderBy('id')->first();
        $createdBy = $teacher?->id;

        $pastSessions = CourseSession::query()
            ->whereDate('session_date', '<', now()->toDateString())
            ->get();

        if ($pastSessions->isEmpty() || $createdBy === null) {
            return;
        }

        // Deterministic pseudo-random spread via crc32 % 100 — repeatable across runs (good for demos).
        $bucket = fn (int $studentId, int $sessionId): int => crc32("{$studentId}-{$sessionId}") % 100;

        foreach ($pastSessions as $session) {
            $studentIds = Enrollment::query()
                ->where('class_group_id', $session->class_group_id)
                ->pluck('student_id')
                ->unique();

            foreach ($studentIds as $studentId) {
                $b = $bucket($studentId, $session->id); // 0..99
                // 0..79 → present (80%), 80..94 → absent (15%), 95..99 → late (5%)
                $status = $b < 80 ? 'present' : ($b < 95 ? 'absent' : 'late');

                Absence::firstOrCreate(
                    [
                        'student_id' => $studentId,
                        'course_session_id' => $session->id,
                    ],
                    [
                        'status' => $status,
                        'created_by' => $createdBy,
                    ],
                );
            }
        }
    }
}
