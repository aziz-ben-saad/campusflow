<?php

namespace App\Notifications;

use App\Models\News;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (via the database channel) when a News article transitions to published.
 * Recipients: every authenticated user except the author.
 */
class NewsPublishedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly News $news) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        // Database channel only — no SMTP setup yet (see EventCancelledNotification).
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'news_published',
            'news_id' => $this->news->id,
            'news_title' => $this->news->title,
            'published_at' => $this->news->published_at?->toIso8601String(),
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
