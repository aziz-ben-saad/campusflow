<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthMeTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_request_returns_401(): void
    {
        $this->getJson('/api/me')->assertStatus(401);
    }

    public function test_authenticated_request_returns_user_payload(): void
    {
        $user = User::factory()->create([
            'name' => 'Bechir Ben Saad',
            'email' => 'bechir@example.test',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.name', 'Bechir Ben Saad')
            ->assertJsonPath('data.email', 'bechir@example.test')
            ->assertJsonPath('data.roles', []);
    }
}
