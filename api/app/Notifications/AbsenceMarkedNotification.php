<?php

namespace App\Notifications;

use App\Models\Absence;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) to a student when their attendance for a session
 * has just been marked as `absent` or `late`. The student's `present` status
 * does NOT trigger a notification.
 */
class AbsenceMarkedNotification extends Notification
{
    use Queueable;

    /**
     * @param  Absence  $absence  the just-saved absence row (with course_session relation eager-loadable).
     */
    public function __construct(public readonly Absence $absence) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        $session = $this->absence->courseSession;
        $session?->loadMissing(['subject', 'classGroup']);

        return [
            'type' => 'absence_marked',
            'absence_id' => $this->absence->id,
            'session_id' => $session?->id,
            'status' => $this->absence->status, // 'absent' or 'late'
            'subject_name' => $session?->subject?->name,
            'class_group_name' => $session?->classGroup?->name,
            'session_date' => $session?->session_date?->toDateString(),
            'start_time' => $session?->start_time,
            'end_time' => $session?->end_time,
            'kind' => $session?->kind,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
