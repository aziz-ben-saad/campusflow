<?php

namespace App\Notifications;

use App\Models\Assignment;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) to the assignment's teacher when admin/agent rejects
 * their submitted devoir. The devoir returns to 'draft' so the teacher can fix
 * and resubmit. The rejection note (if any) is included in the payload.
 */
class AssignmentRejectedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly Assignment $assignment,
        public readonly ?string $note,
    ) {}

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
            'type' => 'assignment_rejected',
            'assignment_id' => $this->assignment->id,
            'assignment_title' => $this->assignment->title,
            'assignment_type' => $this->assignment->type,
            'subject_name' => $this->assignment->subject?->name,
            'class_group_name' => $this->assignment->classGroup?->name,
            'note' => $this->note,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
