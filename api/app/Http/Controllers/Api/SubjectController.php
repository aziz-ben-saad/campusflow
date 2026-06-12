<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSubjectRequest;
use App\Http\Requests\SyncSubjectTeachersRequest;
use App\Http\Requests\UpdateSubjectRequest;
use App\Http\Resources\SubjectResource;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class SubjectController extends Controller
{
    private const RELATIONS = ['department', 'level', 'teachers'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $query = Subject::query()->with(self::RELATIONS);

        if ($request->filled('department_id')) {
            $query->where('department_id', $request->integer('department_id'));
        }
        if ($request->filled('level_id')) {
            $query->where('level_id', $request->integer('level_id'));
        }

        return SubjectResource::collection($query->orderBy('code')->paginate($perPage));
    }

    public function store(StoreSubjectRequest $request): JsonResponse
    {
        $subject = Subject::create($request->validated());

        return (new SubjectResource($subject->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Subject $subject): SubjectResource
    {
        return new SubjectResource($subject->load(self::RELATIONS));
    }

    public function update(UpdateSubjectRequest $request, Subject $subject): SubjectResource
    {
        $subject->update($request->validated());

        return new SubjectResource($subject->load(self::RELATIONS));
    }

    public function destroy(Subject $subject): Response
    {
        $subject->delete();

        return response()->noContent();
    }

    /**
     * Replace the set of teachers attached to this subject. Idempotent (sync).
     * Only admin can call this — see decisions.md "subject↔teacher M:N".
     */
    public function syncTeachers(SyncSubjectTeachersRequest $request, Subject $subject): SubjectResource
    {
        $subject->teachers()->sync($request->validated()['teacher_ids']);

        return new SubjectResource($subject->load(self::RELATIONS));
    }
}
