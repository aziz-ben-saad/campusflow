<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_validation_errors_when_fields_missing(): void
    {
        $this->postJson('/api/login', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_login_fails_with_wrong_credentials(): void
    {
        User::factory()->create([
            'email' => 'bechir@example.test',
            'password' => 'correct-password',
        ]);

        $this->postJson('/api/login', [
            'email' => 'bechir@example.test',
            'password' => 'wrong-password',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);

        $this->assertGuest();
    }

    public function test_login_succeeds_with_valid_credentials(): void
    {
        $user = User::factory()->create([
            'email' => 'bechir@example.test',
            'password' => 'correct-password',
        ]);

        $this->postJson('/api/login', [
            'email' => 'bechir@example.test',
            'password' => 'correct-password',
        ])
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', 'bechir@example.test');

        $this->assertAuthenticatedAs($user);
    }
}
