<?php

namespace App\Notifications;

use App\Models\Justification;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Notifies the owning student when staff approves or rejects their justification.
 * Sent via both database (in-app bell) and mail (when MAIL_MAILER is configured).
 */
class JustificationDecidedNotification extends Notification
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
        $session = $this->justification->absence?->courseSession;
        $sessionLabel = $session
            ? sprintf('%s du %s', $session->subject?->name ?? '—', $session->session_date?->format('d/m/Y') ?? '—')
            : 'votre absence';

        $approved = $this->justification->status === 'approved';
        $title = $approved ? 'Justification approuvée' : 'Justification rejetée';
        $intro = $approved
            ? "Votre justification pour $sessionLabel a été approuvée par la scolarité."
            : "Votre justification pour $sessionLabel a été rejetée par la scolarité.";

        $msg = (new MailMessage)
            ->subject("CampusFlow — $title")
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line($intro);

        if (! $approved) {
            $msg->line('Vous pouvez soumettre une nouvelle pièce justificative depuis votre espace.');
        }
        if ($this->justification->validation_note) {
            $msg->line('Note de la scolarité : ' . $this->justification->validation_note);
        }

        return $msg
            ->action('Voir mes absences', rtrim(env('SPA_URL', 'http://localhost:5173'), '/') . '/me/absences')
            ->line('— CampusFlow');
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        $absence = $this->justification->absence;
        $session = $absence?->courseSession;

        return [
            'type' => 'justification_decided',
            'justification_id' => $this->justification->id,
            'status' => $this->justification->status, // approved | rejected
            'validation_note' => $this->justification->validation_note,
            'absence_id' => $this->justification->absence_id,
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
