<?php

namespace App\Notifications;

use App\Models\Justification;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Notifies admin/agent when a student submits a new justification — useful so the
 * review queue doesn't go unnoticed.
 */
class JustificationSubmittedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly Justification $justification) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $absence = $this->justification->absence;
        $student = $absence?->student;
        $session = $absence?->courseSession;
        $studentName = $student?->user?->name ?? 'un étudiant';
        $sessionLabel = $session
            ? sprintf('%s du %s', $session->subject?->name ?? '—', $session->session_date?->format('d/m/Y') ?? '—')
            : 'une absence';

        return (new MailMessage)
            ->subject('CampusFlow — Nouvelle justification à valider')
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line("$studentName vient de déposer une justification pour $sessionLabel.")
            ->line('Motif : ' . ($this->justification->reason ?? '—'))
            ->action('Examiner la justification', rtrim(env('SPA_URL', 'http://localhost:5173'), '/') . '/justifications')
            ->line('— CampusFlow');
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        $absence = $this->justification->absence;
        $student = $absence?->student;
        $session = $absence?->courseSession;

        return [
            'type' => 'justification_submitted',
            'justification_id' => $this->justification->id,
            'student_id' => $student?->id,
            'student_name' => $student?->user?->name,
            'session_date' => $session?->session_date?->toDateString(),
            'subject_name' => $session?->subject?->name,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
