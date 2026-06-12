<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SetSpecialtyHeadTeacherRequest;
use App\Http\Requests\StoreSpecialtyRequest;
use App\Http\Requests\UpdateSpecialtyRequest;
use App\Http\Resources\SpecialtyResource;
use App\Models\Specialty;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class SpecialtyController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = Specialty::query()->with(['department', 'headTeacher']);

        if ($request->filled('department_id')) {
            $query->where('department_id', $request->integer('department_id'));
        }

        $specialties = $query->orderBy('name')->paginate($perPage);

        return SpecialtyResource::collection($specialties);
    }

    public function store(StoreSpecialtyRequest $request): JsonResponse
    {
        $specialty = Specialty::create($request->validated())->load('department');

        return (new SpecialtyResource($specialty))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Specialty $specialty): SpecialtyResource
    {
        return new SpecialtyResource($specialty->load(['department', 'headTeacher']));
    }

    public function update(UpdateSpecialtyRequest $request, Specialty $specialty): SpecialtyResource
    {
        $specialty->update($request->validated());

        return new SpecialtyResource($specialty->load(['department', 'headTeacher']));
    }

    public function destroy(Specialty $specialty): Response
    {
        $specialty->delete();

        return response()->noContent();
    }

    /**
     * Affecter (or clear) le responsable enseignant de la spécialité.
     * Admin-only — see decisions.md "specialty.head_teacher_id 1:1".
     */
    public function setHeadTeacher(SetSpecialtyHeadTeacherRequest $request, Specialty $specialty): SpecialtyResource
    {
        $specialty->update(['head_teacher_id' => $request->validated()['teacher_id']]);

        return new SpecialtyResource($specialty->load(['department', 'headTeacher']));
    }
}
