<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthLogoutTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_logout_returns_401(): void
    {
        $this->postJson('/api/logout')->assertStatus(401);
    }

    public function test_authenticated_logout_returns_204(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/logout')->assertNoContent();
    }
}
