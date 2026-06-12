<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\GradeResource;
use App\Models\Grade;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MyGradesController extends Controller
{
    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        $student = Student::query()->where('user_id', $request->user()->id)->first();
        if ($student === null) {
            return GradeResource::collection(
                Grade::query()->whereRaw('1=0')->paginate($perPage)
            );
        }

        $query = Grade::query()
            ->where('student_id', $student->id)
            ->whereHas('assignment', fn ($q) => $q->whereNotNull('published_at'))
            ->with(['assignment.subject', 'assignment.classGroup', 'assignment.teacher']);

        if ($request->filled('subject_id')) {
            $query->whereHas('assignment', fn ($q) => $q->where('subject_id', $request->integer('subject_id')));
        }

        $query->orderByDesc('graded_at')->orderByDesc('id');

        return GradeResource::collection($query->paginate($perPage));
    }
}
