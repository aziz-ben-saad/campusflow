<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    // ===== FORGOT =====

    public function test_forgot_validation_requires_email(): void
    {
        $this->postJson('/api/forgot-password', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    public function test_forgot_returns_200_even_for_unknown_email_no_leak(): void
    {
        Notification::fake();

        $this->postJson('/api/forgot-password', ['email' => 'nobody@nowhere.test'])
            ->assertOk()
            ->assertJsonStructure(['message']);

        Notification::assertNothingSent();
    }

    public function test_forgot_sends_reset_link_for_existing_email(): void
    {
        Notification::fake();

        $user = User::factory()->create(['email' => 'real@user.test']);

        $this->postJson('/api/forgot-password', ['email' => 'real@user.test'])
            ->assertOk();

        Notification::assertSentTo($user, ResetPassword::class);
    }

    // ===== RESET =====

    public function test_reset_with_valid_token_changes_password(): void
    {
        $user = User::factory()->create([
            'email' => 'reset@user.test',
            'password' => Hash::make('old-password'),
        ]);
        $token = Password::createToken($user);

        $this->postJson('/api/reset-password', [
            'token' => $token,
            'email' => 'reset@user.test',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertOk()->assertJsonStructure(['message']);

        $this->assertTrue(Hash::check('new-password-123', $user->fresh()->password));
        $this->assertFalse(Hash::check('old-password', $user->fresh()->password));
    }

    public function test_reset_with_invalid_token_returns_422(): void
    {
        User::factory()->create(['email' => 'reset@user.test']);

        $this->postJson('/api/reset-password', [
            'token' => 'completely-invalid-token',
            'email' => 'reset@user.test',
            'password' => 'something-strong',
            'password_confirmation' => 'something-strong',
        ])->assertStatus(422);
    }

    public function test_reset_validates_password_confirmation(): void
    {
        $user = User::factory()->create(['email' => 'mismatch@user.test']);
        $token = Password::createToken($user);

        $this->postJson('/api/reset-password', [
            'token' => $token,
            'email' => 'mismatch@user.test',
            'password' => 'new-password-123',
            'password_confirmation' => 'different-password',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }

    public function test_reset_validates_min_length(): void
    {
        $user = User::factory()->create(['email' => 'short@user.test']);
        $token = Password::createToken($user);

        $this->postJson('/api/reset-password', [
            'token' => $token,
            'email' => 'short@user.test',
            'password' => 'tiny',
            'password_confirmation' => 'tiny',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }
}
