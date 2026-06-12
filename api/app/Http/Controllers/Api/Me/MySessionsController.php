<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseSessionResource;
use App\Models\CourseSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MySessionsController extends Controller
{
    private const RELATIONS = ['subject', 'classGroup'];

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = CourseSession::query()
            ->where('teacher_id', $request->user()->id)
            ->with(self::RELATIONS)
            ->withCount('absences as marks_count');

        if ($request->filled('from')) {
            $query->whereDate('session_date', '>=', $request->input('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('session_date', '<=', $request->input('to'));
        }

        $query->orderBy('session_date')->orderBy('start_time');

        return CourseSessionResource::collection($query->paginate($perPage));
    }
}
