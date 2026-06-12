<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAcademicCalendarEventRequest;
use App\Http\Requests\UpdateAcademicCalendarEventRequest;
use App\Http\Resources\AcademicCalendarEventResource;
use App\Models\AcademicCalendarEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class AcademicCalendarEventController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 100), 1), 500);

        $query = AcademicCalendarEvent::query()->with('academicYear');

        if ($request->filled('academic_year_id')) {
            $query->where('academic_year_id', $request->integer('academic_year_id'));
        }

        return AcademicCalendarEventResource::collection(
            $query->orderBy('starts_on')->paginate($perPage),
        );
    }

    public function show(AcademicCalendarEvent $academicCalendarEvent): AcademicCalendarEventResource
    {
        return new AcademicCalendarEventResource($academicCalendarEvent->load('academicYear'));
    }

    public function store(StoreAcademicCalendarEventRequest $request): JsonResponse
    {
        $event = AcademicCalendarEvent::create($request->validated());

        return (new AcademicCalendarEventResource($event->load('academicYear')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(
        UpdateAcademicCalendarEventRequest $request,
        AcademicCalendarEvent $academicCalendarEvent,
    ): AcademicCalendarEventResource {
        $academicCalendarEvent->update($request->validated());

        return new AcademicCalendarEventResource($academicCalendarEvent->load('academicYear'));
    }

    public function destroy(AcademicCalendarEvent $academicCalendarEvent): Response
    {
        $academicCalendarEvent->delete();

        return response()->noContent();
    }
}
