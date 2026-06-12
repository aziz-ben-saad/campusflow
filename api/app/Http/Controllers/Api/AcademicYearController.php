<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAcademicYearRequest;
use App\Http\Requests\UpdateAcademicYearRequest;
use App\Http\Resources\AcademicYearResource;
use App\Models\AcademicYear;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class AcademicYearController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $years = AcademicYear::query()
            ->orderByDesc('starts_on')
            ->orderByDesc('name')
            ->paginate($perPage);

        return AcademicYearResource::collection($years);
    }

    public function store(StoreAcademicYearRequest $request): JsonResponse
    {
        $year = AcademicYear::create($request->validated());

        return (new AcademicYearResource($year))
            ->response()
            ->setStatusCode(201);
    }

    public function show(AcademicYear $academicYear): AcademicYearResource
    {
        return new AcademicYearResource($academicYear);
    }

    public function update(UpdateAcademicYearRequest $request, AcademicYear $academicYear): AcademicYearResource
    {
        $academicYear->update($request->validated());

        return new AcademicYearResource($academicYear);
    }

    public function destroy(AcademicYear $academicYear): Response
    {
        $academicYear->delete();

        return response()->noContent();
    }
}
