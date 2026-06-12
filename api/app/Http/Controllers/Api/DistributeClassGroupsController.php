<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DistributeClassGroupsRequest;
use App\Services\ClassGroupDistributor;
use Illuminate\Http\JsonResponse;

class DistributeClassGroupsController extends Controller
{
    public function __invoke(DistributeClassGroupsRequest $request): JsonResponse
    {
        $result = ClassGroupDistributor::run(
            academicYearId: $request->integer('academic_year_id'),
            departmentId: $request->integer('department_id'),
            specialtyId: $request->input('specialty_id') === null
                ? null
                : (int) $request->input('specialty_id'),
            levelId: $request->integer('level_id'),
            force: (bool) $request->boolean('force', false),
        );

        return response()->json(['data' => $result]);
    }
}
