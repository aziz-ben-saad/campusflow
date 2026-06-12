<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseMaterialResource;
use App\Models\CourseMaterial;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MyCourseMaterialsController extends Controller
{
    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $student = Student::query()->where('user_id', $request->user()->id)->first();
        if ($student === null) {
            // Non-students get an empty paginated list (cleaner than 404 for the SPA).
            return CourseMaterialResource::collection(
                CourseMaterial::query()->whereRaw('1=0')->paginate($perPage)
            );
        }

        $groupIds = Enrollment::query()
            ->where('student_id', $student->id)
            ->whereNotNull('class_group_id')
            ->pluck('class_group_id')
            ->unique()
            ->values()
            ->all();

        $query = CourseMaterial::query()
            ->whereIn('class_group_id', $groupIds)
            ->with(['subject', 'classGroup', 'teacher']);

        if ($request->filled('subject_id')) {
            $query->where('subject_id', $request->integer('subject_id'));
        }

        $query->orderByDesc('created_at')->orderByDesc('id');

        return CourseMaterialResource::collection($query->paginate($perPage));
    }
}
