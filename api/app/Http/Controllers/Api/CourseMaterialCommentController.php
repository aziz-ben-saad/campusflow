<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseMaterialCommentResource;
use App\Models\CourseMaterial;
use App\Models\CourseMaterialComment;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CourseMaterialCommentController extends Controller
{
    public function index(Request $request, CourseMaterial $courseMaterial): AnonymousResourceCollection
    {
        $this->ensureCanView($request, $courseMaterial);

        $comments = $courseMaterial->comments()
            ->with('user')
            ->orderBy('created_at')
            ->paginate(50);

        return CourseMaterialCommentResource::collection($comments);
    }

    public function store(Request $request, CourseMaterial $courseMaterial): JsonResponse
    {
        $this->ensureCanView($request, $courseMaterial);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $comment = $courseMaterial->comments()->create([
            'user_id' => $request->user()->id,
            'body' => $validated['body'],
        ]);

        return (new CourseMaterialCommentResource($comment->load('user')))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, CourseMaterial $courseMaterial, CourseMaterialComment $comment): Response
    {
        abort_unless($comment->course_material_id === $courseMaterial->id, 404);

        $user = $request->user();
        // Author can delete their own comment, admin/agent can delete any.
        $canDelete = $comment->user_id === $user->id || $user->hasAnyRole(['admin', 'agent'])
            || ($user->hasRole('teacher') && $courseMaterial->teacher_id === $user->id);

        abort_unless($canDelete, 403);

        $comment->delete();

        return response()->noContent();
    }

    /**
     * Same scope rule as CourseMaterialController::ensureCanView.
     * Anyone who can SEE the material can read + post comments.
     */
    private function ensureCanView(Request $request, CourseMaterial $material): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        if ($user->hasRole('teacher') && $user->id === $material->teacher_id) {
            return;
        }
        $student = Student::query()->where('user_id', $user->id)->first();
        if ($student !== null) {
            $isEnrolled = Enrollment::query()
                ->where('student_id', $student->id)
                ->where('class_group_id', $material->class_group_id)
                ->exists();
            if ($isEnrolled) {
                return;
            }
        }
        abort(403);
    }
}
