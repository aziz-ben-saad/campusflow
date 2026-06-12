<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;
use App\Notifications\EventCancelledNotification;
use App\Notifications\EventPublishedNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class EventController extends Controller
{
    private const RELATIONS = ['creator'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = Event::query()->with(self::RELATIONS);

        $user = $request->user();
        $isStaff = $user->hasAnyRole(['admin', 'agent']);

        if (! $isStaff) {
            // Non-staff: only published, non-cancelled events. Cancelled stay visible to staff.
            $query->published();
        } elseif ($request->input('filter') === 'trashed') {
            $query->onlyTrashed();
        } elseif ($request->filled('filter')) {
            match ($request->input('filter')) {
                'published' => $query->published(),
                'drafts' => $query->whereNull('published_at'),
                'cancelled' => $query->whereNotNull('cancelled_at'),
                default => null,
            };
        }

        $query->orderBy('starts_at');

        $paginator = $query->paginate($perPage);

        $this->hydrateExtras($paginator->getCollection(), $user);

        return EventResource::collection($paginator);
    }

    public function store(StoreEventRequest $request): JsonResponse
    {
        $event = Event::create([
            ...$request->validated(),
            'created_by' => $request->user()->id,
        ]);

        if ($event->isPublished()) {
            $this->notifyPublished($event);
        }

        $this->hydrateExtras(collect([$event]), $request->user());

        return (new EventResource($event->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, Event $event): EventResource
    {
        $user = $request->user();
        $isStaff = $user->hasAnyRole(['admin', 'agent']);

        if (! $isStaff && ! $event->isPublished()) {
            abort(404);
        }

        $event->load(self::RELATIONS);
        $this->hydrateExtras(collect([$event]), $user);

        return new EventResource($event);
    }

    public function update(UpdateEventRequest $request, Event $event): EventResource
    {
        $wasPublished = $event->isPublished();

        $event->update($request->validated());
        $event->refresh();

        if (! $wasPublished && $event->isPublished()) {
            $this->notifyPublished($event);
        }

        $event->load(self::RELATIONS);
        $this->hydrateExtras(collect([$event]), $request->user());

        return new EventResource($event);
    }

    public function destroy(Event $event): Response
    {
        // Soft-delete: registrations remain, the event is hidden from public lists
        // and can be restored. Cancellation is a separate action.
        $event->delete();

        return response()->noContent();
    }

    /** Admin only — restore a soft-deleted event. */
    public function restore(int $id, Request $request): EventResource
    {
        $event = Event::withTrashed()->findOrFail($id);
        $event->restore();
        $event->load(self::RELATIONS);
        $this->hydrateExtras(collect([$event]), $request->user());

        return new EventResource($event);
    }

    /**
     * Soft cancel: sets cancelled_at, prevents future registrations, and notifies all
     * currently-active registered students. The event row is preserved for audit/history.
     */
    public function cancel(Request $request, Event $event): EventResource
    {
        if ($event->isCancelled()) {
            throw ValidationException::withMessages([
                'event' => 'Cet événement est déjà annulé.',
            ]);
        }

        $reason = $request->input('reason');
        $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($event, $reason) {
            $event->update(['cancelled_at' => now()]);

            $activeRegistrants = $event->activeRegistrations()
                ->with('student.user')
                ->get()
                ->pluck('student.user')
                ->filter();

            Notification::send($activeRegistrants, new EventCancelledNotification($event, $reason));
        });

        $event->load(self::RELATIONS);
        $this->hydrateExtras(collect([$event]), $request->user());

        return new EventResource($event);
    }

    /**
     * Send the event-published notification to every user except the creator.
     * Database channel — see decisions.md "notifications: database channel".
     */
    private function notifyPublished(Event $event): void
    {
        $recipients = User::query()
            ->when($event->created_by !== null, fn ($q) => $q->where('id', '!=', $event->created_by))
            ->get();

        Notification::send($recipients, new EventPublishedNotification($event));
    }

    /**
     * Attach computed extras to events: registered_count (always), my_registration_status
     * (if the authed user is a student). Avoids triggering N+1 inside the resource.
     *
     * @param  \Illuminate\Support\Collection<int, Event>  $events
     */
    private function hydrateExtras(\Illuminate\Support\Collection $events, $user): void
    {
        if ($events->isEmpty()) return;

        $eventIds = $events->pluck('id');

        // Registered counts grouped by event_id, status='active' only.
        $counts = EventRegistration::query()
            ->whereIn('event_id', $eventIds)
            ->where('status', 'active')
            ->groupBy('event_id')
            ->selectRaw('event_id, COUNT(*) as c')
            ->pluck('c', 'event_id');

        // My registration status (active|cancelled|null) per event, only if user has a student.
        $myStatuses = collect();
        if ($user && $user->student) {
            $myStatuses = EventRegistration::query()
                ->whereIn('event_id', $eventIds)
                ->where('student_id', $user->student->id)
                ->orderByDesc('id') // most recent first; in case of cancel→re-register cycles
                ->get(['event_id', 'status'])
                ->groupBy('event_id')
                ->map(fn ($rows) => $rows->first()->status);
        }

        foreach ($events as $event) {
            $event->registered_count = (int) ($counts[$event->id] ?? 0);
            $event->my_registration_status = $myStatuses[$event->id] ?? null;
        }
    }
}
