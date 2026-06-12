<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventRegistrationResource;
use App\Models\Event;
use App\Models\EventRegistration;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MyEventRegistrationController extends Controller
{
    private const RELATIONS = ['event.creator'];

    /** Lists the authed student's registrations (active + cancelled). */
    public function index(Request $request): AnonymousResourceCollection
    {
        $student = $request->user()->student;
        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = EventRegistration::query()
            ->where('student_id', $student->id)
            ->with(self::RELATIONS);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $query->join('events', 'event_registrations.event_id', '=', 'events.id')
            ->orderBy('events.starts_at', 'desc')
            ->select('event_registrations.*');

        return EventRegistrationResource::collection($query->paginate($perPage));
    }

    /**
     * Register the authed student to an event.
     * Transactional invariant — runs under DB::transaction with lockForUpdate on the event row:
     *   1. Re-load the event with a row lock so concurrent registrations serialize.
     *   2. Reject if the event is cancelled, draft, or its starts_at is past.
     *   3. Reject if the student already has an active registration on this event.
     *   4. Count active registrations; reject (409) if >= capacity.
     *   5. Insert a new row with status=active, status='cancelled' rows from prior cycles preserved.
     */
    public function store(Request $request, Event $event): JsonResponse
    {
        $student = $request->user()->student;
        if (! $student) {
            abort(403, 'Only students can register to events.');
        }

        $registration = DB::transaction(function () use ($event, $student) {
            // Lock the event row for the duration of this transaction.
            $locked = Event::query()
                ->where('id', $event->id)
                ->lockForUpdate()
                ->first();

            if ($locked === null) {
                abort(404);
            }

            if ($locked->isCancelled()) {
                throw ValidationException::withMessages([
                    'event' => 'Cet événement a été annulé.',
                ]);
            }

            if (! $locked->isPublished()) {
                throw ValidationException::withMessages([
                    'event' => 'Cet événement n\'est pas (encore) publié.',
                ]);
            }

            if ($locked->starts_at !== null && $locked->starts_at->isPast()) {
                throw ValidationException::withMessages([
                    'event' => 'Cet événement est déjà passé.',
                ]);
            }

            $alreadyActive = EventRegistration::query()
                ->where('event_id', $locked->id)
                ->where('student_id', $student->id)
                ->where('status', 'active')
                ->exists();

            if ($alreadyActive) {
                throw ValidationException::withMessages([
                    'registration' => 'Vous êtes déjà inscrit(e) à cet événement.',
                ]);
            }

            $activeCount = EventRegistration::query()
                ->where('event_id', $locked->id)
                ->where('status', 'active')
                ->count();

            if ($activeCount >= $locked->capacity) {
                abort(409, 'Cet événement est complet.');
            }

            return EventRegistration::create([
                'event_id' => $locked->id,
                'student_id' => $student->id,
                'status' => 'active',
                'registered_at' => now(),
            ]);
        });

        return (new EventRegistrationResource($registration->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    /** Cancel the authed student's active registration on an event (frees a slot). */
    public function destroy(Request $request, Event $event): Response
    {
        $student = $request->user()->student;
        if (! $student) {
            abort(403, 'Only students can cancel their registration.');
        }

        $registration = EventRegistration::query()
            ->where('event_id', $event->id)
            ->where('student_id', $student->id)
            ->where('status', 'active')
            ->first();

        if ($registration === null) {
            abort(404, 'Aucune inscription active à annuler.');
        }

        $registration->update([
            'status' => 'cancelled',
            'cancelled_at' => now(),
        ]);

        return response()->noContent();
    }
}
