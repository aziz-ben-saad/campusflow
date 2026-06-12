<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DuplicateWeekRequest;
use App\Http\Requests\StoreCourseSessionRequest;
use App\Http\Requests\UpdateCourseSessionRequest;
use App\Http\Resources\CourseSessionResource;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\User;
use App\Notifications\ExamScheduledNotification;
use App\Notifications\SessionCancelledNotification;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class CourseSessionController extends Controller
{
    private const RELATIONS = ['subject', 'teacher', 'classGroup'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = CourseSession::query()->with(self::RELATIONS);

        if ($request->filled('teacher_id')) {
            $query->where('teacher_id', $request->integer('teacher_id'));
        }
        if ($request->filled('class_group_id')) {
            $query->where('class_group_id', $request->integer('class_group_id'));
        }
        if ($request->filled('subject_id')) {
            $query->where('subject_id', $request->integer('subject_id'));
        }
        if ($request->filled('from')) {
            $query->whereDate('session_date', '>=', $request->input('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('session_date', '<=', $request->input('to'));
        }

        $query->orderBy('session_date', 'desc')->orderBy('start_time');

        return CourseSessionResource::collection($query->paginate($perPage));
    }

    public function store(StoreCourseSessionRequest $request): JsonResponse
    {
        $session = CourseSession::create($request->validated());

        if ($session->kind === 'exam') {
            $this->notifyExamScheduled($session);
        }

        return (new CourseSessionResource($session->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function show(CourseSession $courseSession): CourseSessionResource
    {
        return new CourseSessionResource($courseSession->load(self::RELATIONS));
    }

    public function update(UpdateCourseSessionRequest $request, CourseSession $courseSession): CourseSessionResource
    {
        $wasExam = $courseSession->kind === 'exam';

        $courseSession->update($request->validated());
        $courseSession->refresh();

        // Promoting a non-exam session to exam fans the notification out once.
        if (! $wasExam && $courseSession->kind === 'exam') {
            $this->notifyExamScheduled($courseSession);
        }

        return new CourseSessionResource($courseSession->load(self::RELATIONS));
    }

    public function destroy(CourseSession $courseSession): Response
    {
        // Snapshot the displayable fields BEFORE the delete so the cancellation
        // notification can render without re-fetching a row that no longer exists.
        $courseSession->loadMissing(['subject', 'classGroup']);
        $snapshot = [
            'session_id' => $courseSession->id,
            'subject_name' => $courseSession->subject?->name,
            'class_group_id' => $courseSession->class_group_id,
            'class_group_name' => $courseSession->classGroup?->name,
            'session_date' => $courseSession->session_date?->toDateString(),
            'start_time' => $courseSession->start_time,
            'end_time' => $courseSession->end_time,
            'kind' => $courseSession->kind,
        ];

        $studentUserIds = Enrollment::query()
            ->where('class_group_id', $courseSession->class_group_id)
            ->join('students', 'enrollments.student_id', '=', 'students.id')
            ->pluck('students.user_id')
            ->unique()
            ->filter();

        $courseSession->delete();

        if ($studentUserIds->isNotEmpty()) {
            $recipients = User::query()->whereIn('id', $studentUserIds)->get();
            Notification::send($recipients, new SessionCancelledNotification($snapshot));
        }

        return response()->noContent();
    }

    /**
     * Duplicate every session in [source_week_start, source_week_start + 6 days]
     * onto each Monday-aligned week in [target_weeks_start, target_weeks_end].
     * Idempotent: a target slot keyed by (class_group_id, session_date, start_time)
     * that already has a session is skipped, never overwritten.
     */
    public function duplicateWeek(DuplicateWeekRequest $request): JsonResponse
    {
        $sourceMonday = Carbon::parse($request->input('source_week_start'))->startOfDay();
        $sourceSunday = $sourceMonday->copy()->addDays(6);
        $targetStart = Carbon::parse($request->input('target_weeks_start'))->startOfDay();
        $targetEnd = Carbon::parse($request->input('target_weeks_end'))->startOfDay();
        $classGroupId = $request->input('class_group_id');

        $sourceQuery = CourseSession::query()
            ->whereBetween('session_date', [$sourceMonday->toDateString(), $sourceSunday->toDateString()]);
        if ($classGroupId !== null) {
            $sourceQuery->where('class_group_id', (int) $classGroupId);
        }
        $sourceSessions = $sourceQuery->get();

        $created = 0;
        $skipped = 0;

        DB::transaction(function () use (
            $sourceSessions, $sourceMonday, $targetStart, $targetEnd, &$created, &$skipped
        ): void {
            for ($week = $targetStart->copy(); $week->lte($targetEnd); $week->addDays(7)) {
                if ($week->equalTo($sourceMonday)) {
                    continue; // duplicating onto self has no effect; skip explicitly
                }
                foreach ($sourceSessions as $src) {
                    // Source dates fall in [Mon..Sun]; offset from Monday is (ISO-1) ∈ [0..6].
                    $dayOffset = Carbon::parse($src->session_date)->dayOfWeekIso - 1;
                    $newDate = $week->copy()->addDays($dayOffset)->toDateString();

                    $exists = CourseSession::query()
                        ->where('class_group_id', $src->class_group_id)
                        ->whereDate('session_date', $newDate)
                        ->where('start_time', $src->start_time)
                        ->exists();

                    if ($exists) {
                        $skipped++;
                        continue;
                    }

                    CourseSession::create([
                        'subject_id' => $src->subject_id,
                        'teacher_id' => $src->teacher_id,
                        'class_group_id' => $src->class_group_id,
                        'kind' => $src->kind,
                        'session_date' => $newDate,
                        'start_time' => $src->start_time,
                        'end_time' => $src->end_time,
                        'room' => $src->room,
                    ]);
                    $created++;
                }
            }
        });

        return response()->json([
            'created' => $created,
            'skipped' => $skipped,
            'source_count' => $sourceSessions->count(),
        ]);
    }

    /**
     * Audit-log timeline for a session — every create/update/delete event
     * recorded by the Auditable trait. Admin-only.
     */
    public function auditLogs(CourseSession $courseSession): JsonResponse
    {
        $logs = $courseSession->auditLogs()
            ->with('user')
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn ($log) => [
                'id' => $log->id,
                'event' => $log->event,
                'old_values' => $log->old_values,
                'new_values' => $log->new_values,
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->toIso8601String(),
                'user' => $log->user ? [
                    'id' => $log->user->id,
                    'name' => $log->user->name,
                    'email' => $log->user->email,
                ] : null,
            ]);

        return response()->json(['data' => $logs]);
    }

    /**
     * Notify every student currently enrolled in the session's class group
     * that an exam has been scheduled. Database channel only.
     */
    private function notifyExamScheduled(CourseSession $session): void
    {
        $studentUserIds = Enrollment::query()
            ->where('class_group_id', $session->class_group_id)
            ->join('students', 'enrollments.student_id', '=', 'students.id')
            ->pluck('students.user_id')
            ->unique()
            ->filter();

        if ($studentUserIds->isEmpty()) {
            return;
        }

        $recipients = User::query()->whereIn('id', $studentUserIds)->get();
        Notification::send($recipients, new ExamScheduledNotification($session));
    }
}
