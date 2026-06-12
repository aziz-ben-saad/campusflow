<?php

namespace App\Notifications;

use App\Models\Assignment;
use App\Models\Grade;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) to a student when a grade has just been recorded
 * for them on a *published* assignment. Drafts do not notify — students
 * shouldn't learn about grades on a devoir they don't yet know exists.
 */
class GradeReceivedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly Grade $grade,
        public readonly Assignment $assignment,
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
            'type' => 'grade_received',
            'grade_id' => $this->grade->id,
            'assignment_id' => $this->assignment->id,
            'assignment_title' => $this->assignment->title,
            'assignment_type' => $this->assignment->type,
            'subject_name' => $this->assignment->subject?->name,
            'class_group_name' => $this->assignment->classGroup?->name,
            'score' => $this->grade->score !== null ? (float) $this->grade->score : null,
            'max_score' => $this->assignment->max_score !== null ? (float) $this->assignment->max_score : null,
            'comment' => $this->grade->comment,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
