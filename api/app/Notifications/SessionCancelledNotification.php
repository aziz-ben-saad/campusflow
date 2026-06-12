<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) when a CourseSession is destroyed (annulée). The
 * session is gone by the time recipients read this — we capture a snapshot of
 * its identifying fields in the constructor so the renderer has enough to
 * display without a follow-up DB query.
 */
class SessionCancelledNotification extends Notification
{
    use Queueable;

    /**
     * @param  array<string,mixed>  $snapshot  precomputed payload (subject_name, class_group_name, session_date, etc.)
     */
    public function __construct(public readonly array $snapshot) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        return array_merge(['type' => 'session_cancelled'], $this->snapshot);
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
