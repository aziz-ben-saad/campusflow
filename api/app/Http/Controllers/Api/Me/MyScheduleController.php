<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseSessionResource;
use App\Models\CourseSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Returns the authed student's schedule (sessions of their class groups within a date range).
 * Distinct from `/api/me/sessions` which is teacher-scoped (`teacher_id = auth->id`).
 */
class MyScheduleController extends Controller
{
    private const RELATIONS = ['subject', 'teacher', 'classGroup'];

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $student = $request->user()->student;
        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        $classGroupIds = $student->enrollments()
            ->whereNotNull('class_group_id')
            ->pluck('class_group_id')
            ->unique()
            ->values()
            ->all();

        // Default range: current ISO week (Monday → Sunday) — matches the frontend week view.
        $from = $request->input('from', now()->startOfWeek()->toDateString());
        $to = $request->input('to', now()->endOfWeek()->toDateString());

        $perPage = min(max((int) $request->input('per_page', 50), 1), 200);

        $query = CourseSession::query()
            ->whereIn('class_group_id', $classGroupIds)
            ->whereDate('session_date', '>=', $from)
            ->whereDate('session_date', '<=', $to)
            ->with(self::RELATIONS)
            ->orderBy('session_date')
            ->orderBy('start_time');

        return CourseSessionResource::collection($query->paginate($perPage));
    }
}
