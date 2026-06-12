<?php

namespace App\Notifications;

use App\Models\CourseSession;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) when an exam session is created (kind=exam).
 * Recipients: all students enrolled in the session's class group at the time
 * of dispatch — see CourseSessionController::notifyExamScheduled.
 */
class ExamScheduledNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly CourseSession $session) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        $this->session->loadMissing(['subject', 'classGroup']);

        return [
            'type' => 'exam_scheduled',
            'session_id' => $this->session->id,
            'subject_name' => $this->session->subject?->name,
            'class_group_name' => $this->session->classGroup?->name,
            'session_date' => $this->session->session_date?->toDateString(),
            'start_time' => $this->session->start_time,
            'end_time' => $this->session->end_time,
            'room' => $this->session->room,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
