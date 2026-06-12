<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Event;
use App\Models\Justification;
use App\Models\Student;
use Illuminate\Http\JsonResponse;

class AgentDashboardController extends Controller
{
    /**
     * One-shot payload for the agent dashboard. Avoids 4–5 separate calls on
     * page load. Read-only — admin and agent only (route middleware enforces).
     */
    public function __invoke(): JsonResponse
    {
        $studentsTotal = Student::query()->count();

        $pendingCount = Justification::query()->where('status', 'pending')->count();

        $enrollmentsWithoutGroupCount = Enrollment::query()
            ->whereNull('class_group_id')
            ->where('status', 'enrolled')
            ->count();

        $upcomingEventsCount = Event::query()
            ->published()
            ->where('starts_at', '>=', now())
            ->count();

        $pendingJustifications = Justification::query()
            ->where('status', 'pending')
            ->with([
                'absence.student.user',
                'absence.courseSession.subject',
                'absence.courseSession.classGroup',
            ])
            ->orderBy('created_at')
            ->limit(5)
            ->get()
            ->map(fn (Justification $j) => [
                'id' => $j->id,
                'reason' => $j->reason,
                'created_at' => $j->created_at,
                'has_file' => $j->file_path !== null,
                'student_name' => $j->absence?->student?->user?->name,
                'subject_name' => $j->absence?->courseSession?->subject?->name,
                'class_group_name' => $j->absence?->courseSession?->classGroup?->name,
                'session_date' => $j->absence?->courseSession?->session_date,
            ]);

        $enrollmentsWithoutGroup = Enrollment::query()
            ->whereNull('class_group_id')
            ->where('status', 'enrolled')
            ->with(['student.user', 'department', 'specialty', 'level', 'academicYear'])
            ->orderBy('id', 'desc')
            ->limit(5)
            ->get()
            ->map(function (Enrollment $e) {
                // Eligible groups = same academic year + department + level (+ specialty if set).
                $eligibleQuery = ClassGroup::query()
                    ->where('academic_year_id', $e->academic_year_id)
                    ->where('department_id', $e->department_id)
                    ->where('level_id', $e->level_id);
                if ($e->specialty_id !== null) {
                    $eligibleQuery->where('specialty_id', $e->specialty_id);
                } else {
                    $eligibleQuery->whereNull('specialty_id');
                }
                $eligible = $eligibleQuery
                    ->orderBy('name')
                    ->get(['id', 'name'])
                    ->map(fn (ClassGroup $g) => ['id' => $g->id, 'name' => $g->name])
                    ->values();

                return [
                    'id' => $e->id,
                    'student_id' => $e->student_id,
                    'student_name' => $e->student?->user?->name,
                    'student_number' => $e->student?->student_number,
                    'department_name' => $e->department?->name,
                    'specialty_name' => $e->specialty?->name,
                    'level_name' => $e->level?->name,
                    'academic_year_name' => $e->academicYear?->name,
                    'eligible_groups' => $eligible,
                ];
            });

        $upcomingEvents = Event::query()
            ->published()
            ->where('starts_at', '>=', now())
            ->orderBy('starts_at')
            ->limit(5)
            ->get(['id', 'title', 'starts_at', 'capacity', 'location'])
            ->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'starts_at' => $event->starts_at,
                'location' => $event->location,
                'capacity' => $event->capacity,
                'registrations_count' => $event->activeRegistrations()->count(),
            ]);

        return response()->json([
            'data' => [
                'stats' => [
                    'students_total' => $studentsTotal,
                    'pending_justifications' => $pendingCount,
                    'enrollments_without_group' => $enrollmentsWithoutGroupCount,
                    'upcoming_events' => $upcomingEventsCount,
                ],
                'pending_justifications' => $pendingJustifications,
                'enrollments_without_group' => $enrollmentsWithoutGroup,
                'upcoming_events' => $upcomingEvents,
            ],
        ]);
    }
}
