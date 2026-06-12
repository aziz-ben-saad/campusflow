<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AcademicYearTest extends TestCase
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
        $this->getJson('/api/academic-years')->assertStatus(401);
    }

    public function test_authenticated_user_can_list_academic_years(): void
    {
        AcademicYear::factory()->count(3)->create();
        Sanctum::actingAs($this->student());

        $this->getJson('/api/academic-years')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'starts_on', 'ends_on', 'is_current']],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_index_per_page_is_capped_at_100(): void
    {
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/academic-years?per_page=500')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 100);
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $year = AcademicYear::factory()->create();
        $this->getJson("/api/academic-years/{$year->id}")->assertStatus(401);
    }

    public function test_show_returns_is_current_when_today_in_range(): void
    {
        $year = AcademicYear::factory()->create([
            'name' => 'CURRENT',
            'starts_on' => now()->subMonth()->toDateString(),
            'ends_on' => now()->addMonth()->toDateString(),
        ]);
        Sanctum::actingAs($this->student());

        $this->getJson("/api/academic-years/{$year->id}")
            ->assertOk()
            ->assertJsonPath('data.is_current', true);
    }

    public function test_show_returns_is_current_false_when_today_outside_range(): void
    {
        $year = AcademicYear::factory()->create([
            'name' => '2010-2011',
            'starts_on' => '2010-09-01',
            'ends_on' => '2011-06-30',
        ]);
        Sanctum::actingAs($this->student());

        $this->getJson("/api/academic-years/{$year->id}")
            ->assertOk()
            ->assertJsonPath('data.is_current', false);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $this->postJson('/api/academic-years', ['name' => '2025-2026'])
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_store(): void
    {
        Sanctum::actingAs($this->student());

        $this->postJson('/api/academic-years', ['name' => '2025-2026'])
            ->assertStatus(403);
    }

    public function test_store_validates_required_name(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/academic-years', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_store_validates_unique_name(): void
    {
        AcademicYear::factory()->create(['name' => '2025-2026']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/academic-years', ['name' => '2025-2026'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_store_validates_ends_after_starts(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/academic-years', [
            'name' => '2099-2098',
            'starts_on' => '2099-09-01',
            'ends_on' => '2098-06-30',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['ends_on']);
    }

    public function test_admin_can_store(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/academic-years', [
            'name' => '2025-2026',
            'starts_on' => '2025-09-01',
            'ends_on' => '2026-06-30',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', '2025-2026')
            ->assertJsonPath('data.starts_on', '2025-09-01');

        $this->assertDatabaseHas('academic_years', ['name' => '2025-2026']);
    }

    // ===== UPDATE =====

    public function test_update_requires_authentication(): void
    {
        $year = AcademicYear::factory()->create();
        $this->putJson("/api/academic-years/{$year->id}", ['name' => 'X'])
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_update(): void
    {
        $year = AcademicYear::factory()->create();
        Sanctum::actingAs($this->student());

        $this->putJson("/api/academic-years/{$year->id}", ['name' => 'X'])
            ->assertStatus(403);
    }

    public function test_admin_can_update(): void
    {
        $year = AcademicYear::factory()->create(['name' => '2024-2025']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/academic-years/{$year->id}", [
            'name' => '2025-2026',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', '2025-2026');
    }

    // ===== DESTROY =====

    public function test_destroy_requires_authentication(): void
    {
        $year = AcademicYear::factory()->create();
        $this->deleteJson("/api/academic-years/{$year->id}")->assertStatus(401);
    }

    public function test_non_admin_cannot_destroy(): void
    {
        $year = AcademicYear::factory()->create();
        Sanctum::actingAs($this->student());

        $this->deleteJson("/api/academic-years/{$year->id}")->assertStatus(403);
    }

    public function test_admin_can_destroy(): void
    {
        $year = AcademicYear::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/academic-years/{$year->id}")->assertNoContent();

        $this->assertDatabaseMissing('academic_years', ['id' => $year->id]);
    }
}
