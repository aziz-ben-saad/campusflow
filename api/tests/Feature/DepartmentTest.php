<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DepartmentTest extends TestCase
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
        $this->getJson('/api/departments')->assertStatus(401);
    }

    public function test_authenticated_user_can_list_departments(): void
    {
        Department::factory()->count(3)->create();
        Sanctum::actingAs($this->student());

        $this->getJson('/api/departments')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'code', 'description']],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_index_paginates_with_per_page_param(): void
    {
        Department::factory()->count(20)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/departments?per_page=5')
            ->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.total', 20)
            ->assertJsonPath('meta.per_page', 5);
    }

    public function test_index_per_page_is_capped_at_100(): void
    {
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/departments?per_page=500')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 100);
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $department = Department::factory()->create();
        $this->getJson("/api/departments/{$department->id}")->assertStatus(401);
    }

    public function test_authenticated_user_can_show_department(): void
    {
        $department = Department::factory()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/departments/{$department->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $department->id)
            ->assertJsonPath('data.name', $department->name)
            ->assertJsonPath('data.code', $department->code);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $this->postJson('/api/departments', ['name' => 'X', 'code' => 'X'])
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_store(): void
    {
        Sanctum::actingAs($this->student());

        $this->postJson('/api/departments', [
            'name' => 'Informatique',
            'code' => 'INFO',
        ])->assertStatus(403);
    }

    public function test_store_validates_required_fields(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/departments', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'code']);
    }

    public function test_store_validates_unique_code(): void
    {
        Department::factory()->create(['code' => 'INFO']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/departments', [
            'name' => 'Autre Informatique',
            'code' => 'INFO',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);
    }

    public function test_admin_can_store(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/departments', [
            'name' => 'Informatique',
            'code' => 'INFO',
            'description' => 'Sciences info.',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Informatique')
            ->assertJsonPath('data.code', 'INFO');

        $this->assertDatabaseHas('departments', [
            'code' => 'INFO',
            'name' => 'Informatique',
        ]);
    }

    // ===== UPDATE =====

    public function test_update_requires_authentication(): void
    {
        $department = Department::factory()->create();

        $this->putJson("/api/departments/{$department->id}", ['name' => 'New'])
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_update(): void
    {
        $department = Department::factory()->create();
        Sanctum::actingAs($this->student());

        $this->putJson("/api/departments/{$department->id}", ['name' => 'New'])
            ->assertStatus(403);
    }

    public function test_admin_can_update(): void
    {
        $department = Department::factory()->create(['name' => 'Old', 'code' => 'OLD']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/departments/{$department->id}", [
            'name' => 'New Name',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.code', 'OLD');

        $this->assertDatabaseHas('departments', [
            'id' => $department->id,
            'name' => 'New Name',
        ]);
    }

    // ===== DESTROY =====

    public function test_destroy_requires_authentication(): void
    {
        $department = Department::factory()->create();
        $this->deleteJson("/api/departments/{$department->id}")->assertStatus(401);
    }

    public function test_non_admin_cannot_destroy(): void
    {
        $department = Department::factory()->create();
        Sanctum::actingAs($this->student());

        $this->deleteJson("/api/departments/{$department->id}")->assertStatus(403);
    }

    public function test_admin_can_destroy(): void
    {
        $department = Department::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/departments/{$department->id}")->assertNoContent();

        $this->assertDatabaseMissing('departments', ['id' => $department->id]);
    }
}
