<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreLevelRequest;
use App\Http\Requests\UpdateLevelRequest;
use App\Http\Resources\LevelResource;
use App\Models\Level;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class LevelController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $levels = Level::query()
            ->orderBy('rank')
            ->orderBy('name')
            ->paginate($perPage);

        return LevelResource::collection($levels);
    }

    public function store(StoreLevelRequest $request): JsonResponse
    {
        $level = Level::create($request->validated());

        return (new LevelResource($level))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Level $level): LevelResource
    {
        return new LevelResource($level);
    }

    public function update(UpdateLevelRequest $request, Level $level): LevelResource
    {
        $level->update($request->validated());

        return new LevelResource($level);
    }

    public function destroy(Level $level): Response
    {
        $level->delete();

        return response()->noContent();
    }
}
