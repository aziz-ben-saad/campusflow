<?php

namespace Tests\Feature;

use App\Models\Level;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LevelTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User
    {
        return tap(User::factory()->create())->assignRole('admin');
    }

    private function student(): User
    {
        return tap(User::factory()->create())->assignRole('student');
    }

    // ===== INDEX =====

    public function test_index_requires_authentication(): void
    {
        $this->getJson('/api/levels')->assertStatus(401);
    }

    public function test_authenticated_user_can_list_levels(): void
    {
        Level::factory()->count(3)->create();
        Sanctum::actingAs($this->student());

        $this->getJson('/api/levels')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'rank']],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_index_orders_by_rank_then_name(): void
    {
        Level::factory()->create(['name' => 'M1', 'rank' => 4]);
        Level::factory()->create(['name' => 'L1', 'rank' => 1]);
        Level::factory()->create(['name' => 'L2', 'rank' => 2]);
        Sanctum::actingAs($this->student());

        $this->getJson('/api/levels')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'L1')
            ->assertJsonPath('data.1.name', 'L2')
            ->assertJsonPath('data.2.name', 'M1');
    }

    public function test_index_per_page_is_capped_at_100(): void
    {
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/levels?per_page=500')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 100);
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $level = Level::factory()->create();
        $this->getJson("/api/levels/{$level->id}")->assertStatus(401);
    }

    public function test_authenticated_user_can_show_level(): void
    {
        $level = Level::factory()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/levels/{$level->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $level->id)
            ->assertJsonPath('data.name', $level->name);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $this->postJson('/api/levels', ['name' => 'X'])->assertStatus(401);
    }

    public function test_non_admin_cannot_store(): void
    {
        Sanctum::actingAs($this->student());

        $this->postJson('/api/levels', ['name' => 'L1'])
            ->assertStatus(403);
    }

    public function test_store_validates_required_name(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/levels', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_store_validates_unique_name(): void
    {
        Level::factory()->create(['name' => 'L1']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/levels', ['name' => 'L1'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_admin_can_store(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/levels', ['name' => 'M1', 'rank' => 4])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'M1')
            ->assertJsonPath('data.rank', 4);

        $this->assertDatabaseHas('levels', ['name' => 'M1', 'rank' => 4]);
    }

    // ===== UPDATE =====

    public function test_update_requires_authentication(): void
    {
        $level = Level::factory()->create();
        $this->putJson("/api/levels/{$level->id}", ['name' => 'X'])
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_update(): void
    {
        $level = Level::factory()->create();
        Sanctum::actingAs($this->student());

        $this->putJson("/api/levels/{$level->id}", ['name' => 'X'])
            ->assertStatus(403);
    }

    public function test_admin_can_update(): void
    {
        $level = Level::factory()->create(['name' => 'L1', 'rank' => 1]);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/levels/{$level->id}", ['rank' => 9])
            ->assertOk()
            ->assertJsonPath('data.name', 'L1')
            ->assertJsonPath('data.rank', 9);
    }

    // ===== DESTROY =====

    public function test_destroy_requires_authentication(): void
    {
        $level = Level::factory()->create();
        $this->deleteJson("/api/levels/{$level->id}")->assertStatus(401);
    }

    public function test_non_admin_cannot_destroy(): void
    {
        $level = Level::factory()->create();
        Sanctum::actingAs($this->student());

        $this->deleteJson("/api/levels/{$level->id}")->assertStatus(403);
    }

    public function test_admin_can_destroy(): void
    {
        $level = Level::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/levels/{$level->id}")->assertNoContent();

        $this->assertDatabaseMissing('levels', ['id' => $level->id]);
    }
}
