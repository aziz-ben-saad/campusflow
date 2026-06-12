<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Password-reset email points at the SPA route (not a web Laravel route).
        // SPA_URL defaults to localhost:5173 (Vite dev) — override in prod via env.
        ResetPassword::createUrlUsing(function ($notifiable, string $token) {
            $base = rtrim(env('SPA_URL', 'http://localhost:5173'), '/');
            $email = urlencode($notifiable->getEmailForPasswordReset());

            return "$base/reset-password?token=$token&email=$email";
        });
    }
}
