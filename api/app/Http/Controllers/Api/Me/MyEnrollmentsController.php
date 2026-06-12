<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\EnrollmentResource;
use App\Models\Enrollment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MyEnrollmentsController extends Controller
{
    private const RELATIONS = ['academicYear', 'department', 'specialty', 'classGroup', 'level'];

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $student = $request->user()->student;

        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $enrollments = Enrollment::query()
            ->where('student_id', $student->id)
            ->with(self::RELATIONS)
            ->orderByDesc('academic_year_id')
            ->orderBy('id')
            ->paginate($perPage);

        return EnrollmentResource::collection($enrollments);
    }
}
