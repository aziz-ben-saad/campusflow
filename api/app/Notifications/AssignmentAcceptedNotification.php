<?php

namespace App\Notifications;

use App\Models\Assignment;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) to the assignment's teacher when admin/agent accepts
 * their submitted devoir and publishes it to students. Symmetric counterpart to
 * AssignmentRejectedNotification.
 *
 * Only fires on the submitted → published transition. Direct admin publish of
 * a draft (no prior submission) does not trigger this notification.
 */
class AssignmentAcceptedNotification extends Notification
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
            'type' => 'assignment_accepted',
            'assignment_id' => $this->assignment->id,
            'assignment_title' => $this->assignment->title,
            'assignment_type' => $this->assignment->type,
            'subject_name' => $this->assignment->subject?->name,
            'class_group_name' => $this->assignment->classGroup?->name,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
