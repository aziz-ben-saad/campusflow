<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyProfileTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function authedUser(): User
    {
        return tap(User::factory()->create([
            'name' => 'Original Name',
            'email' => 'original@test.com',
            'password' => Hash::make('current-pw-123'),
        ]))->assignRole('student');
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->patchJson('/api/me/profile', ['name' => 'X'])->assertStatus(401);
    }

    public function test_authed_user_can_update_their_name(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', ['name' => 'New Name'])
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name');

        $this->assertSame('New Name', $user->fresh()->name);
    }

    public function test_authed_user_can_update_their_email(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', ['email' => 'new@test.com'])
            ->assertOk()
            ->assertJsonPath('data.email', 'new@test.com');
    }

    public function test_email_update_rejected_when_already_taken_by_another_user(): void
    {
        User::factory()->create(['email' => 'taken@test.com']);
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', ['email' => 'taken@test.com'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_email_update_allows_keeping_same_email(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', [
            'name' => 'Updated Name',
            'email' => $user->email,
        ])->assertOk();
    }

    public function test_password_change_requires_current_password(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', [
            'password' => 'new-strong-pw-123',
            'password_confirmation' => 'new-strong-pw-123',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);
    }

    public function test_password_change_rejects_wrong_current_password(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', [
            'current_password' => 'wrong-pw',
            'password' => 'new-strong-pw-123',
            'password_confirmation' => 'new-strong-pw-123',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);
    }

    public function test_password_change_with_correct_current_password_updates_hash(): void
    {
        $user = $this->authedUser();
        $hashBefore = $user->password;
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', [
            'current_password' => 'current-pw-123',
            'password' => 'new-strong-pw-123',
            'password_confirmation' => 'new-strong-pw-123',
        ])->assertOk();

        $user->refresh();
        $this->assertNotSame($hashBefore, $user->password);
        $this->assertTrue(Hash::check('new-strong-pw-123', $user->password));
    }

    public function test_password_change_rejects_confirmation_mismatch(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', [
            'current_password' => 'current-pw-123',
            'password' => 'new-strong-pw-123',
            'password_confirmation' => 'different',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    public function test_update_keeps_password_when_field_omitted(): void
    {
        $user = $this->authedUser();
        $hashBefore = $user->password;
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', ['name' => 'Just renaming'])->assertOk();

        $this->assertSame($hashBefore, $user->fresh()->password);
    }

    public function test_password_min_length_enforced(): void
    {
        $user = $this->authedUser();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me/profile', [
            'current_password' => 'current-pw-123',
            'password' => 'short',
            'password_confirmation' => 'short',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }
}
