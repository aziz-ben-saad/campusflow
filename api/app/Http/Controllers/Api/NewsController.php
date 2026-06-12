<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreNewsRequest;
use App\Http\Requests\UpdateNewsRequest;
use App\Http\Resources\NewsResource;
use App\Models\News;
use App\Models\User;
use App\Notifications\NewsPublishedNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Notification;

class NewsController extends Controller
{
    private const RELATIONS = ['author'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = News::query()->with(self::RELATIONS);

        $isStaff = $request->user()->hasAnyRole(['admin', 'agent']);

        if (! $isStaff) {
            // Non-staff users (students, teachers) ONLY see currently-published news.
            $query->published();
        } elseif ($request->input('filter') === 'trashed') {
            // Staff can browse the recycle bin via ?filter=trashed (admin-only at route level).
            $query->onlyTrashed();
        } elseif ($request->filled('filter')) {
            // Staff can narrow with ?filter=published|drafts|scheduled.
            match ($request->input('filter')) {
                'published' => $query->published(),
                'drafts' => $query->whereNull('published_at'),
                'scheduled' => $query->whereNotNull('published_at')->where('published_at', '>', now()),
                default => null,
            };
        }

        $query->orderByDesc('published_at')->orderByDesc('id');

        return NewsResource::collection($query->paginate($perPage));
    }

    public function store(StoreNewsRequest $request): JsonResponse
    {
        $news = News::create([
            ...$request->validated(),
            'author_id' => $request->user()->id,
        ]);

        // Created already in published state? Fan out the notification once.
        if ($news->isPublished()) {
            $this->notifyAudience($news);
        }

        return (new NewsResource($news->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, News $news): NewsResource
    {
        // Non-staff cannot read a draft or future-scheduled article (404 to not leak existence).
        $isStaff = $request->user()->hasAnyRole(['admin', 'agent']);
        if (! $isStaff && ! $news->isPublished()) {
            abort(404);
        }

        return new NewsResource($news->load(self::RELATIONS));
    }

    public function update(UpdateNewsRequest $request, News $news): NewsResource
    {
        $wasPublished = $news->isPublished();

        $news->update($request->validated());

        // Only fire the notification on the not-published → published transition.
        // Re-saving an already-published article must not re-spam everyone.
        if (! $wasPublished && $news->fresh()->isPublished()) {
            $this->notifyAudience($news);
        }

        return new NewsResource($news->load(self::RELATIONS));
    }

    public function destroy(News $news): Response
    {
        // Soft-delete: row stays in `news` with deleted_at set; can be restored.
        $news->delete();

        return response()->noContent();
    }

    /** Admin only — restore a soft-deleted article. */
    public function restore(int $id): NewsResource
    {
        $news = News::withTrashed()->findOrFail($id);
        $news->restore();

        return new NewsResource($news->load(self::RELATIONS));
    }

    /**
     * Send the news-published notification to every user except the author.
     * Database-channel only — see decisions.md "notifications: database channel".
     */
    private function notifyAudience(News $news): void
    {
        $recipients = User::query()
            ->when($news->author_id !== null, fn ($q) => $q->where('id', '!=', $news->author_id))
            ->get();

        Notification::send($recipients, new NewsPublishedNotification($news));
    }
}
