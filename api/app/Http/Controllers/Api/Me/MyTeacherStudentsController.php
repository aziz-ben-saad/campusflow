<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\StudentResource;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Teacher self-service: paginated list of students reached through the
 * teacher's curriculum — every student enrolled in a class that has at
 * least one of "my" matières on its `class_group_subject` pivot.
 *
 * Optional `class_group_id` filter narrows the list to a single class.
 */
class MyTeacherStudentsController extends Controller
{
    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        if (! $user->hasRole('teacher')) {
            abort(404);
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        // Subjects taught by this teacher.
        $mySubjectIds = $user->subjectsTaught()->pluck('subjects.id');
        if ($mySubjectIds->isEmpty()) {
            return $this->emptyPaginated($perPage);
        }

        // Classes that have any of my subjects on their curriculum.
        $myClassIdsQuery = ClassGroup::query()
            ->whereHas('subjects', fn ($q) => $q->whereIn('subjects.id', $mySubjectIds))
            ->select('id');

        // Optional explicit class filter (must intersect with what the teacher actually teaches).
        if ($request->filled('class_group_id')) {
            $myClassIdsQuery->where('id', $request->integer('class_group_id'));
        }

        $myClassIds = $myClassIdsQuery->pluck('id');
        if ($myClassIds->isEmpty()) {
            return $this->emptyPaginated($perPage);
        }

        // Students enrolled in those classes.
        $studentIds = Enrollment::query()
            ->whereIn('class_group_id', $myClassIds)
            ->select('student_id');

        $students = Student::query()
            ->with('user')
            ->whereIn('id', $studentIds)
            ->orderBy('student_number')
            ->paginate($perPage);

        return StudentResource::collection($students);
    }

    /** Empty-result helper that returns the same paginated envelope shape. */
    private function emptyPaginated(int $perPage): AnonymousResourceCollection
    {
        return StudentResource::collection(
            Student::query()->whereRaw('1 = 0')->paginate($perPage),
        );
    }
}
