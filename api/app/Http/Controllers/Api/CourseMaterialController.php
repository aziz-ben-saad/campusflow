<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCourseMaterialRequest;
use App\Http\Resources\CourseMaterialResource;
use App\Models\CourseMaterial;
use App\Models\CourseModuleDocument;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CourseMaterialController extends Controller
{
    private const RELATIONS_LIST = ['subject', 'classGroup', 'teacher'];
    private const RELATIONS_SHOW = ['subject', 'classGroup', 'teacher', 'documents'];
    private const DISK = 'local';

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $user = $request->user();

        $query = CourseMaterial::query()
            ->with(self::RELATIONS_LIST)
            ->withCount('documents');

        if ($user->hasRole('teacher') && ! $user->hasAnyRole(['admin', 'agent'])) {
            $query->where('teacher_id', $user->id);
        }

        if ($request->filled('subject_id')) {
            $query->where('subject_id', $request->integer('subject_id'));
        }
        if ($request->filled('class_group_id')) {
            $query->where('class_group_id', $request->integer('class_group_id'));
        }
        if ($request->filled('teacher_id') && $user->hasAnyRole(['admin', 'agent'])) {
            $query->where('teacher_id', $request->integer('teacher_id'));
        }

        $query->orderByDesc('created_at')->orderByDesc('id');

        return CourseMaterialResource::collection($query->paginate($perPage));
    }

    public function show(Request $request, CourseMaterial $courseMaterial): CourseMaterialResource
    {
        $this->ensureCanView($request, $courseMaterial);

        return new CourseMaterialResource($courseMaterial->load(self::RELATIONS_SHOW));
    }

    public function store(StoreCourseMaterialRequest $request): JsonResponse
    {
        $material = DB::transaction(function () use ($request) {
            $material = CourseMaterial::create([
                'subject_id' => (int) $request->input('subject_id'),
                'class_group_id' => (int) $request->input('class_group_id'),
                'teacher_id' => $request->user()->id,
                'title' => $request->input('title'),
                'description' => $request->input('description'),
                'period' => $request->input('period'),
            ]);

            foreach ($request->file('files', []) as $i => $file) {
                $path = $file->store('course_materials', self::DISK);
                CourseModuleDocument::create([
                    'course_material_id' => $material->id,
                    'file_path' => $path,
                    'original_filename' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType() ?: 'application/octet-stream',
                    'size_bytes' => $file->getSize(),
                    'position' => $i,
                ]);
            }

            return $material;
        });

        return (new CourseMaterialResource($material->load(self::RELATIONS_SHOW)))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, CourseMaterial $courseMaterial): Response
    {
        $this->ensureCanManage($request, $courseMaterial);

        // Delete all stored files first, then the parent (cascades documents).
        foreach ($courseMaterial->documents as $doc) {
            if (Storage::disk(self::DISK)->exists($doc->file_path)) {
                Storage::disk(self::DISK)->delete($doc->file_path);
            }
        }
        $courseMaterial->delete();

        return response()->noContent();
    }

    /**
     * Stream one document of a course module.
     * Authorization: admin/agent any; uploading teacher; enrolled student.
     */
    public function downloadDocument(
        Request $request,
        CourseMaterial $courseMaterial,
        CourseModuleDocument $document,
    ): StreamedResponse {
        abort_unless($document->course_material_id === $courseMaterial->id, 404);

        $this->ensureCanView($request, $courseMaterial);

        abort_unless(Storage::disk(self::DISK)->exists($document->file_path), 404);

        return Storage::disk(self::DISK)->download(
            $document->file_path,
            $document->original_filename,
        );
    }

    private function ensureCanManage(Request $request, CourseMaterial $material): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        abort_unless(
            $user->hasRole('teacher') && $user->id === $material->teacher_id,
            403,
            'Vous ne pouvez supprimer que vos propres supports.',
        );
    }

    private function ensureCanView(Request $request, CourseMaterial $material): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        if ($user->hasRole('teacher') && $user->id === $material->teacher_id) {
            return;
        }
        // Student: enrolled in the class group?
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
