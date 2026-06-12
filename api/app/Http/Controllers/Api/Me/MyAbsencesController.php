<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\AbsenceResource;
use App\Models\Absence;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MyAbsencesController extends Controller
{
    private const RELATIONS = [
        'courseSession.subject',
        'courseSession.classGroup',
        'justification',
    ];

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $student = $request->user()->student;

        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = Absence::query()
            ->where('student_id', $student->id)
            ->with(self::RELATIONS);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $query->join('course_sessions', 'absences.course_session_id', '=', 'course_sessions.id')
            ->orderBy('course_sessions.session_date', 'desc')
            ->orderBy('course_sessions.start_time', 'desc')
            ->select('absences.*');

        return AbsenceResource::collection($query->paginate($perPage));
    }
}
