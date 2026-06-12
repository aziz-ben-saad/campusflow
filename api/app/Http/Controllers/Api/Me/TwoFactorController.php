<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use PragmaRX\Google2FA\Google2FA;

/**
 * TOTP-based 2FA flow:
 *  1. POST /me/2fa/setup — generates a fresh secret + otpauth URL (NOT yet confirmed).
 *  2. POST /me/2fa/confirm — user enters the code from their authenticator;
 *     marks two_factor_confirmed_at on success.
 *  3. POST /me/2fa/disable — user re-enters a current code to turn 2FA off.
 *
 * NOTE: enforcement at login (require code) is NOT wired in this MVP — it would
 * be the next step. The endpoints below let users provision and verify a TOTP
 * secret, which is the heavy lifting; the login gate is small and additive.
 */
class TwoFactorController extends Controller
{
    public function setup(Request $request): JsonResponse
    {
        $user = $request->user();
        $google2fa = new Google2FA();
        $secret = $google2fa->generateSecretKey(32);

        $user->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_confirmed_at' => null,
        ])->save();

        $otpauth = $google2fa->getQRCodeUrl(
            'CampusFlow',
            $user->email,
            $secret,
        );

        return response()->json([
            'data' => [
                'secret' => $secret, // shown ONCE so user can manually input it
                'otpauth_url' => $otpauth, // SPA renders this as a QR code
            ],
        ]);
    }

    public function confirm(Request $request): JsonResponse
    {
        $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user = $request->user();
        if ($user->two_factor_secret === null) {
            throw ValidationException::withMessages(['code' => 'Configuration 2FA non initialisée.']);
        }

        $google2fa = new Google2FA();
        $valid = $google2fa->verifyKey($user->two_factor_secret, (string) $request->input('code'));
        if (! $valid) {
            throw ValidationException::withMessages(['code' => 'Code invalide. Réessayez.']);
        }

        $user->forceFill(['two_factor_confirmed_at' => now()])->save();

        return response()->json(['data' => ['enabled' => true]]);
    }

    public function disable(Request $request): JsonResponse
    {
        $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user = $request->user();
        if (! $user->hasTwoFactorEnabled()) {
            throw ValidationException::withMessages(['code' => '2FA n\'est pas activée.']);
        }

        $google2fa = new Google2FA();
        $valid = $google2fa->verifyKey($user->two_factor_secret, (string) $request->input('code'));
        if (! $valid) {
            throw ValidationException::withMessages(['code' => 'Code invalide.']);
        }

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        return response()->json(['data' => ['enabled' => false]]);
    }

    public function status(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'data' => [
                'enabled' => $user->hasTwoFactorEnabled(),
                'pending_setup' => $user->two_factor_secret !== null && $user->two_factor_confirmed_at === null,
            ],
        ]);
    }
}
