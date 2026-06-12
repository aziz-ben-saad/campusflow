<?php

namespace App\Notifications;

use App\Models\Assignment;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) to admin users when a teacher uploads the exam-paper
 * PDF for one of their devoirs/examens. The admin's job is to download, print
 * physical copies, and flag the assignment as printed.
 */
class ExamPaperUploadedNotification extends Notification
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
        $this->assignment->loadMissing(['subject', 'classGroup', 'teacher']);

        return [
            'type' => 'exam_paper_uploaded',
            'assignment_id' => $this->assignment->id,
            'assignment_title' => $this->assignment->title,
            'assignment_type' => $this->assignment->type,
            'subject_name' => $this->assignment->subject?->name,
            'class_group_name' => $this->assignment->classGroup?->name,
            'teacher_name' => $this->assignment->teacher?->name,
            'original_filename' => $this->assignment->exam_paper_original_filename,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
