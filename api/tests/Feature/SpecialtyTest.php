<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Specialty;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SpecialtyTest extends TestCase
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
        $this->getJson('/api/specialties')->assertStatus(401);
    }

    public function test_authenticated_user_can_list_specialties(): void
    {
        Specialty::factory()->count(3)->create();
        Sanctum::actingAs($this->student());

        $this->getJson('/api/specialties')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'code', 'department_id', 'department' => ['id', 'name', 'code']]],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_index_filters_by_department_id(): void
    {
        $info = Department::factory()->create();
        $gc = Department::factory()->create();
        Specialty::factory()->count(2)->for($info)->create();
        Specialty::factory()->count(3)->for($gc)->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/specialties?department_id={$info->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_eager_loads_department_no_n_plus_1(): void
    {
        Specialty::factory()->count(10)->create();
        Sanctum::actingAs($this->admin());

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/specialties?per_page=10')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(
            8,
            $count,
            "Specialty index ran {$count} queries — likely an N+1 (each row may be re-fetching its department).",
        );
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $specialty = Specialty::factory()->create();
        $this->getJson("/api/specialties/{$specialty->id}")->assertStatus(401);
    }

    public function test_authenticated_user_can_show_specialty_with_department(): void
    {
        $specialty = Specialty::factory()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/specialties/{$specialty->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $specialty->id)
            ->assertJsonPath('data.department.id', $specialty->department_id);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $department = Department::factory()->create();
        $this->postJson('/api/specialties', [
            'department_id' => $department->id,
            'name' => 'X',
            'code' => 'X',
        ])->assertStatus(401);
    }

    public function test_non_admin_cannot_store(): void
    {
        $department = Department::factory()->create();
        Sanctum::actingAs($this->student());

        $this->postJson('/api/specialties', [
            'department_id' => $department->id,
            'name' => 'GL',
            'code' => 'GL',
        ])->assertStatus(403);
    }

    public function test_store_validates_required_fields(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/specialties', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['department_id', 'name', 'code']);
    }

    public function test_store_validates_department_exists(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/specialties', [
            'department_id' => 99999,
            'name' => 'GL',
            'code' => 'GL',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['department_id']);
    }

    public function test_store_validates_unique_name_within_department(): void
    {
        $department = Department::factory()->create();
        Specialty::factory()->for($department)->create(['name' => 'Génie Logiciel']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/specialties', [
            'department_id' => $department->id,
            'name' => 'Génie Logiciel',
            'code' => 'OTHER',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_store_allows_same_name_in_different_department(): void
    {
        $info = Department::factory()->create();
        $gc = Department::factory()->create();
        Specialty::factory()->for($info)->create(['name' => 'Master 1', 'code' => 'M1-INFO']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/specialties', [
            'department_id' => $gc->id,
            'name' => 'Master 1',
            'code' => 'M1-GC',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.department.id', $gc->id);
    }

    public function test_store_validates_globally_unique_code(): void
    {
        Specialty::factory()->create(['code' => 'GL']);
        $department = Department::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/specialties', [
            'department_id' => $department->id,
            'name' => 'Other Name',
            'code' => 'GL',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);
    }

    public function test_admin_can_store(): void
    {
        $department = Department::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/specialties', [
            'department_id' => $department->id,
            'name' => 'Génie Logiciel',
            'code' => 'GL',
            'description' => 'Génie du logiciel.',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Génie Logiciel')
            ->assertJsonPath('data.code', 'GL')
            ->assertJsonPath('data.department.id', $department->id);

        $this->assertDatabaseHas('specialties', [
            'code' => 'GL',
            'department_id' => $department->id,
        ]);
    }

    // ===== UPDATE =====

    public function test_update_requires_authentication(): void
    {
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}", ['name' => 'New'])
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_update(): void
    {
        $specialty = Specialty::factory()->create();
        Sanctum::actingAs($this->student());

        $this->putJson("/api/specialties/{$specialty->id}", ['name' => 'New'])
            ->assertStatus(403);
    }

    public function test_admin_can_update_name_only(): void
    {
        $specialty = Specialty::factory()->create(['name' => 'Old', 'code' => 'CODE']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/specialties/{$specialty->id}", [
            'name' => 'New Name',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.code', 'CODE');
    }

    // ===== DESTROY =====

    public function test_destroy_requires_authentication(): void
    {
        $specialty = Specialty::factory()->create();
        $this->deleteJson("/api/specialties/{$specialty->id}")->assertStatus(401);
    }

    public function test_non_admin_cannot_destroy(): void
    {
        $specialty = Specialty::factory()->create();
        Sanctum::actingAs($this->student());

        $this->deleteJson("/api/specialties/{$specialty->id}")->assertStatus(403);
    }

    public function test_admin_can_destroy(): void
    {
        $specialty = Specialty::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/specialties/{$specialty->id}")->assertNoContent();

        $this->assertDatabaseMissing('specialties', ['id' => $specialty->id]);
    }

    // ===== CASCADE =====

    public function test_deleting_department_cascades_specialties(): void
    {
        $department = Department::factory()->create();
        Specialty::factory()->for($department)->count(3)->create();

        $department->delete();

        $this->assertDatabaseMissing('specialties', ['department_id' => $department->id]);
    }
}
