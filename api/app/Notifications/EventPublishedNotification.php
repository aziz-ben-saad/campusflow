<?php

namespace App\Notifications;

use App\Models\Event;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) when an Event transitions to published.
 * Recipients: every authenticated user except the creator.
 */
class EventPublishedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly Event $event) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'event_published',
            'event_id' => $this->event->id,
            'event_title' => $this->event->title,
            'event_starts_at' => $this->event->starts_at?->toIso8601String(),
            'published_at' => $this->event->published_at?->toIso8601String(),
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
