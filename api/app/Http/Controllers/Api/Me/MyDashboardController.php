<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseSessionResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\NewsResource;
use App\Http\Resources\NotificationResource;
use App\Models\Absence;
use App\Models\AcademicCalendarEvent;
use App\Models\AcademicYear;
use App\Models\Assignment;
use App\Models\CourseSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\News;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MyDashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $student = $user->student;

        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        $classGroupIds = $student->enrollments()
            ->whereNotNull('class_group_id')
            ->pluck('class_group_id')
            ->unique()
            ->values();

        $now = now();

        // Next 3 sessions (today + future) for the student's class groups.
        $nextSessions = CourseSession::query()
            ->whereIn('class_group_id', $classGroupIds)
            ->where(fn ($q) => $q->whereDate('session_date', '>', $now->toDateString())
                ->orWhere(fn ($q2) => $q2->whereDate('session_date', '=', $now->toDateString())
                    ->where('start_time', '>=', $now->format('H:i:s'))))
            ->with(['subject', 'teacher', 'classGroup'])
            ->orderBy('session_date')
            ->orderBy('start_time')
            ->limit(3)
            ->get();

        // Personal attendance counters across all the student's absences.
        $statusCounts = Absence::query()
            ->where('student_id', $student->id)
            ->selectRaw('status, COUNT(*) as c')
            ->groupBy('status')
            ->pluck('c', 'status');

        $present = (int) ($statusCounts['present'] ?? 0);
        $absent = (int) ($statusCounts['absent'] ?? 0);
        $late = (int) ($statusCounts['late'] ?? 0);
        $totalMarks = $present + $absent + $late;
        $attendanceRate = $totalMarks > 0 ? round(($present + $late) / $totalMarks, 4) : null;

        // Pending justifications (the student has submitted but staff hasn't validated yet).
        $pendingJustifications = Absence::query()
            ->where('student_id', $student->id)
            ->whereHas('justification', fn ($q) => $q->where('status', 'pending'))
            ->count();

        // Justifications still missing (status='absent' and no justification yet — actionable for the student).
        $absencesWithoutJustification = Absence::query()
            ->where('student_id', $student->id)
            ->where('status', 'absent')
            ->whereDoesntHave('justification')
            ->count();

        // Upcoming events the student is registered to (active, not past, not cancelled).
        $upcomingRegisteredEvents = EventRegistration::query()
            ->where('student_id', $student->id)
            ->where('status', 'active')
            ->whereHas('event', fn ($q) => $q
                ->whereNull('cancelled_at')
                ->where('starts_at', '>=', $now))
            ->count();

        // Suggested upcoming events (published, not full, not already registered, future).
        $registeredEventIds = EventRegistration::query()
            ->where('student_id', $student->id)
            ->where('status', 'active')
            ->pluck('event_id');

        $suggestedEvents = Event::query()
            ->published()
            ->where('starts_at', '>=', $now)
            ->whereNotIn('id', $registeredEventIds)
            ->orderBy('starts_at')
            ->limit(3)
            ->get();

        // Latest published news (top 3).
        $latestNews = News::query()
            ->published()
            ->with('author')
            ->orderByDesc('published_at')
            ->limit(3)
            ->get();

        // Academic calendar — current academic year + progress + upcoming deadlines.
        // The "current" year is the one the student is enrolled in, falling back
        // to the calendar-current year if the enrollment is missing dates.
        $currentEnrollment = $student->enrollments()
            ->with('academicYear')
            ->orderByDesc('id')
            ->first();
        $academicYear = $currentEnrollment?->academicYear
            ?? AcademicYear::query()
                ->whereDate('starts_on', '<=', $now->toDateString())
                ->whereDate('ends_on', '>=', $now->toDateString())
                ->first();

        $academicCalendar = null;
        if ($academicYear !== null) {
            $start = $academicYear->starts_on;
            $end = $academicYear->ends_on;
            $totalDays = $start && $end ? max(1, $start->diffInDays($end)) : null;
            $elapsedDays = $start && $end
                ? max(0, min($totalDays, $start->diffInDays($now)))
                : null;
            $progressPct = $totalDays > 0 ? round(($elapsedDays / $totalDays) * 100, 1) : null;

            // Upcoming assignment deadlines for the student's class groups (next 30 days).
            $upcomingDeadlines = Assignment::query()
                ->whereIn('class_group_id', $classGroupIds)
                ->whereNotNull('due_date')
                ->whereDate('due_date', '>=', $now->toDateString())
                ->whereDate('due_date', '<=', $now->copy()->addDays(30)->toDateString())
                ->with(['subject', 'classGroup'])
                ->orderBy('due_date')
                ->limit(5)
                ->get()
                ->map(fn (Assignment $a) => [
                    'id' => $a->id,
                    'title' => $a->title,
                    'type' => $a->type,
                    'due_date' => $a->due_date?->toDateString(),
                    'subject_name' => $a->subject?->name,
                    'class_group_name' => $a->classGroup?->name,
                    'days_until' => $a->due_date
                        ? max(0, $now->copy()->startOfDay()->diffInDays($a->due_date->copy()->startOfDay(), false))
                        : null,
                ]);

            // Curated academic calendar events for this year (semester ends, holidays, exams).
            // Show events from the past month + all future ones, ordered chronologically.
            $events = AcademicCalendarEvent::query()
                ->where('academic_year_id', $academicYear->id)
                ->where(function ($q) use ($now) {
                    $q->whereDate('starts_on', '>=', $now->copy()->subDays(30)->toDateString())
                        ->orWhere(function ($q2) use ($now) {
                            $q2->whereNotNull('ends_on')
                                ->whereDate('ends_on', '>=', $now->toDateString());
                        });
                })
                ->orderBy('starts_on')
                ->limit(20)
                ->get()
                ->map(fn (AcademicCalendarEvent $e) => [
                    'id' => $e->id,
                    'title' => $e->title,
                    'description' => $e->description,
                    'starts_on' => $e->starts_on?->toDateString(),
                    'ends_on' => $e->ends_on?->toDateString(),
                    'kind' => $e->kind,
                    'color' => $e->color,
                    'is_past' => $e->ends_on
                        ? $e->ends_on->isBefore($now)
                        : ($e->starts_on?->isBefore($now->copy()->startOfDay()) ?? false),
                ]);

            $academicCalendar = [
                'name' => $academicYear->name,
                'starts_on' => $start?->toDateString(),
                'ends_on' => $end?->toDateString(),
                'is_current' => $academicYear->isCurrent(),
                'progress_pct' => $progressPct,
                'days_elapsed' => $elapsedDays,
                'days_total' => $totalDays,
                'days_remaining' => $totalDays !== null && $elapsedDays !== null
                    ? max(0, $totalDays - $elapsedDays)
                    : null,
                'upcoming_deadlines' => $upcomingDeadlines,
                'events' => $events,
            ];
        }

        // Last 5 unread notifications.
        $unreadNotifications = $user->unreadNotifications()
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();
        $unreadCount = $user->unreadNotifications()->count();

        return response()->json([
            'data' => [
                'student' => [
                    'id' => $student->id,
                    'name' => $user->name,
                    'student_number' => $student->student_number,
                ],
                'kpis' => [
                    'attendance_rate' => $attendanceRate,
                    'absent_count' => $absent,
                    'present_count' => $present,
                    'late_count' => $late,
                    'total_marks' => $totalMarks,
                    'pending_justifications' => $pendingJustifications,
                    'absences_without_justification' => $absencesWithoutJustification,
                    'upcoming_registered_events' => $upcomingRegisteredEvents,
                    'unread_notifications' => $unreadCount,
                ],
                'next_session' => $nextSessions->first()
                    ? CourseSessionResource::make($nextSessions->first())
                    : null,
                'upcoming_sessions' => CourseSessionResource::collection($nextSessions),
                'academic_calendar' => $academicCalendar,
                'suggested_events' => EventResource::collection($suggestedEvents),
                'latest_news' => NewsResource::collection($latestNews),
                'unread_notifications' => NotificationResource::collection($unreadNotifications),
                'computed_at' => $now->toIso8601String(),
            ],
        ]);
    }
}
