<?php

namespace App\Notifications;

use App\Models\Assignment;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) when an Assignment transitions to published.
 * Recipients: students enrolled in the assignment's class group at the time
 * of dispatch — see AssignmentController::notifyPublished.
 */
class AssignmentPublishedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly Assignment $assignment) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        $this->assignment->loadMissing(['subject', 'classGroup']);

        return [
            'type' => 'assignment_published',
            'assignment_id' => $this->assignment->id,
            'assignment_title' => $this->assignment->title,
            'assignment_type' => $this->assignment->type,
            'subject_name' => $this->assignment->subject?->name,
            'class_group_name' => $this->assignment->classGroup?->name,
            'due_date' => $this->assignment->due_date?->toDateString(),
            'max_score' => $this->assignment->max_score !== null ? (float) $this->assignment->max_score : null,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
