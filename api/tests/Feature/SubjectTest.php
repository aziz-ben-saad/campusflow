<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Level;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubjectTest extends TestCase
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

    private function payload(array $overrides = []): array
    {
        $dept = Department::factory()->create();
        $level = Level::factory()->create();

        return array_merge([
            'name' => 'Algorithmique',
            'code' => 'ALGO101',
            'description' => null,
            'department_id' => $dept->id,
            'level_id' => $level->id,
        ], $overrides);
    }

    // ─── 401 unauthenticated ────────────────────────────────────────────────

    public function test_index_requires_auth(): void
    {
        $this->getJson('/api/subjects')->assertUnauthorized();
    }

    public function test_show_requires_auth(): void
    {
        $subject = Subject::factory()->create();
        $this->getJson("/api/subjects/{$subject->id}")->assertUnauthorized();
    }

    public function test_store_requires_auth(): void
    {
        $this->postJson('/api/subjects', [])->assertUnauthorized();
    }

    public function test_update_requires_auth(): void
    {
        $subject = Subject::factory()->create();
        $this->patchJson("/api/subjects/{$subject->id}", [])->assertUnauthorized();
    }

    public function test_destroy_requires_auth(): void
    {
        $subject = Subject::factory()->create();
        $this->deleteJson("/api/subjects/{$subject->id}")->assertUnauthorized();
    }

    // ─── 403 non-admin mutations ─────────────────────────────────────────────

    public function test_store_forbidden_for_non_admin(): void
    {
        Sanctum::actingAs($this->student());
        $this->postJson('/api/subjects', $this->payload())->assertForbidden();
    }

    public function test_update_forbidden_for_non_admin(): void
    {
        Sanctum::actingAs($this->student());
        $subject = Subject::factory()->create();
        $this->patchJson("/api/subjects/{$subject->id}", ['name' => 'X'])->assertForbidden();
    }

    public function test_destroy_forbidden_for_non_admin(): void
    {
        Sanctum::actingAs($this->student());
        $subject = Subject::factory()->create();
        $this->deleteJson("/api/subjects/{$subject->id}")->assertForbidden();
    }

    // ─── 422 validation ──────────────────────────────────────────────────────

    public function test_store_requires_name_code_department_level(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/subjects', [])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'code', 'department_id', 'level_id']);
    }

    public function test_store_rejects_duplicate_code(): void
    {
        Sanctum::actingAs($this->admin());
        Subject::factory()->create(['code' => 'DUP100']);
        $this->postJson('/api/subjects', $this->payload(['code' => 'DUP100']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);
    }

    public function test_store_rejects_nonexistent_department(): void
    {
        Sanctum::actingAs($this->admin());
        $level = Level::factory()->create();
        $this->postJson('/api/subjects', [
            'name' => 'X', 'code' => 'X001',
            'department_id' => 9999, 'level_id' => $level->id,
        ])->assertUnprocessable()->assertJsonValidationErrors(['department_id']);
    }

    public function test_store_rejects_nonexistent_level(): void
    {
        Sanctum::actingAs($this->admin());
        $dept = Department::factory()->create();
        $this->postJson('/api/subjects', [
            'name' => 'X', 'code' => 'X002',
            'department_id' => $dept->id, 'level_id' => 9999,
        ])->assertUnprocessable()->assertJsonValidationErrors(['level_id']);
    }

    // ─── Happy paths ─────────────────────────────────────────────────────────

    public function test_index_returns_paginated_subjects(): void
    {
        Sanctum::actingAs($this->student());
        Subject::factory()->count(3)->create();
        $this->getJson('/api/subjects?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_per_page_clamped_to_100(): void
    {
        Sanctum::actingAs($this->student());
        Subject::factory()->count(5)->create();
        $response = $this->getJson('/api/subjects?per_page=500')->assertOk();
        $this->assertLessThanOrEqual(100, $response->json('meta.per_page'));
    }

    public function test_store_creates_subject(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/subjects', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.code', 'ALGO101');
    }

    public function test_show_returns_subject_with_relations(): void
    {
        Sanctum::actingAs($this->student());
        $subject = Subject::factory()->create();
        $this->getJson("/api/subjects/{$subject->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $subject->id)
            ->assertJsonStructure(['data' => ['id', 'name', 'code', 'department', 'level']]);
    }

    public function test_update_subject(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create(['name' => 'Old']);
        $this->patchJson("/api/subjects/{$subject->id}", ['name' => 'New'])
            ->assertOk()
            ->assertJsonPath('data.name', 'New');
    }

    public function test_update_allows_same_code_on_self(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create(['code' => 'MY001']);
        $this->patchJson("/api/subjects/{$subject->id}", ['code' => 'MY001'])->assertOk();
    }

    public function test_destroy_deletes_subject(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $this->deleteJson("/api/subjects/{$subject->id}")->assertNoContent();
        $this->assertDatabaseMissing('subjects', ['id' => $subject->id]);
    }

    public function test_department_filter_works(): void
    {
        Sanctum::actingAs($this->student());
        $dept = Department::factory()->create();
        $level = Level::factory()->create();
        Subject::factory()->create(['department_id' => $dept->id, 'level_id' => $level->id]);
        Subject::factory()->create();

        $this->getJson("/api/subjects?department_id={$dept->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_no_n_plus_one_on_index(): void
    {
        Sanctum::actingAs($this->student());
        Subject::factory()->count(10)->create();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/subjects?per_page=10')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(8, $count, "Index ran {$count} queries — likely N+1.");
    }
}
