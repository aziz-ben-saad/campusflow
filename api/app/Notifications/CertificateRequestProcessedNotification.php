<?php

namespace App\Notifications;

use App\Models\CertificateRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Sent (database channel) to a student when the scolarité processes their
 * certificate request — accepts (approved / ready) or rejects it.
 */
class CertificateRequestProcessedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly CertificateRequest $certificateRequest) {}

    /** @return array<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string,mixed> */
    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'certificate_request_processed',
            'certificate_request_id' => $this->certificateRequest->id,
            'certificate_type' => $this->certificateRequest->type,
            'status' => $this->certificateRequest->status,
            'agent_note' => $this->certificateRequest->agent_note,
        ];
    }

    /** @return array<string,mixed> */
    public function toArray(object $notifiable): array
    {
        return $this->toDatabase($notifiable);
    }
}
