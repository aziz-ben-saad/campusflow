<?php

namespace App\Notifications;

use App\Models\Event;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class EventCancelledNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly Event $event,
        public readonly ?string $reason = null,
    ) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $when = $this->event->starts_at?->format('d/m/Y à H:i') ?? '—';
        $msg = (new MailMessage)
            ->subject("CampusFlow — Événement annulé : {$this->event->title}")
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line("L'événement « {$this->event->title} » prévu le $when a été annulé.");
        if ($this->reason) {
            $msg->line('Motif : ' . $this->reason);
        }

        return $msg
            ->action('Voir tous les événements', rtrim(env('SPA_URL', 'http://localhost:5173'), '/') . '/events')
            ->line('— CampusFlow');
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'event_cancelled',
            'event_id' => $this->event->id,
            'event_title' => $this->event->title,
            'event_starts_at' => $this->event->starts_at?->toIso8601String(),
            'reason' => $this->reason,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
