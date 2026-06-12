<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;

/**
 * Like Laravel's default VerifyEmail, but the action button targets the SPA
 * (which then POSTs back to /api/email/verify with the signed params).
 */
class VerifyEmailSpa extends VerifyEmail
{
    public function toMail(object $notifiable): MailMessage
    {
        $apiUrl = URL::temporarySignedRoute(
            'verification.verify',
            Carbon::now()->addMinutes(60),
            [
                'id' => $notifiable->getKey(),
                'hash' => sha1($notifiable->getEmailForVerification()),
            ],
        );

        // The SPA picks up the params from the URL and POSTs them back to the api.
        $spaUrl = rtrim(env('SPA_URL', 'http://localhost:5173'), '/').'/email/verify?'.parse_url($apiUrl, PHP_URL_QUERY)
            .'&id='.$notifiable->getKey()
            .'&hash='.sha1($notifiable->getEmailForVerification());

        return (new MailMessage)
            ->subject('CampusFlow — Vérifiez votre adresse email')
            ->greeting('Bonjour '.($notifiable->name ?? ''))
            ->line('Cliquez ci-dessous pour confirmer votre adresse email. Le lien expire dans 60 minutes.')
            ->action('Vérifier mon email', $spaUrl)
            ->line('Si vous n\'avez pas créé de compte CampusFlow, ignorez cet email.');
    }
}
