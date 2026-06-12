<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class TwoFactorTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_unauthenticated_cannot_setup(): void
    {
        $this->postJson('/api/me/2fa/setup')->assertUnauthorized();
    }

    public function test_setup_returns_secret_and_otpauth_url(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/me/2fa/setup')->assertOk();
        $secret = $response->json('data.secret');
        $url = $response->json('data.otpauth_url');

        $this->assertNotEmpty($secret);
        $this->assertStringContainsString('otpauth://totp/CampusFlow', $url);
        $this->assertStringContainsString('@', urldecode($url)); // contains user email
        $this->assertNotNull($user->fresh()->two_factor_secret);
        $this->assertNull($user->fresh()->two_factor_confirmed_at);
    }

    public function test_confirm_with_valid_code_enables_2fa(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $this->postJson('/api/me/2fa/setup');
        $secret = $user->fresh()->two_factor_secret;

        $google2fa = new Google2FA();
        $code = $google2fa->getCurrentOtp($secret);

        $this->postJson('/api/me/2fa/confirm', ['code' => $code])
            ->assertOk()
            ->assertJsonPath('data.enabled', true);

        $this->assertNotNull($user->fresh()->two_factor_confirmed_at);
    }

    public function test_confirm_with_invalid_code_fails(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $this->postJson('/api/me/2fa/setup');

        $this->postJson('/api/me/2fa/confirm', ['code' => '000000'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);

        $this->assertNull($user->fresh()->two_factor_confirmed_at);
    }

    public function test_disable_requires_valid_code(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $this->postJson('/api/me/2fa/setup');
        $secret = $user->fresh()->two_factor_secret;
        $google2fa = new Google2FA();
        $this->postJson('/api/me/2fa/confirm', ['code' => $google2fa->getCurrentOtp($secret)]);

        // Wrong code → fail
        $this->postJson('/api/me/2fa/disable', ['code' => '000000'])
            ->assertUnprocessable();

        // Correct code → success
        $this->postJson('/api/me/2fa/disable', ['code' => $google2fa->getCurrentOtp($secret)])
            ->assertOk()
            ->assertJsonPath('data.enabled', false);

        $this->assertNull($user->fresh()->two_factor_secret);
        $this->assertNull($user->fresh()->two_factor_confirmed_at);
    }

    public function test_status_reports_state_correctly(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/me/2fa')
            ->assertOk()
            ->assertJsonPath('data.enabled', false)
            ->assertJsonPath('data.pending_setup', false);

        $this->postJson('/api/me/2fa/setup');
        $this->getJson('/api/me/2fa')
            ->assertOk()
            ->assertJsonPath('data.enabled', false)
            ->assertJsonPath('data.pending_setup', true);

        $google2fa = new Google2FA();
        $secret = $user->fresh()->two_factor_secret;
        $this->postJson('/api/me/2fa/confirm', ['code' => $google2fa->getCurrentOtp($secret)]);

        $this->getJson('/api/me/2fa')
            ->assertOk()
            ->assertJsonPath('data.enabled', true)
            ->assertJsonPath('data.pending_setup', false);
    }
}
