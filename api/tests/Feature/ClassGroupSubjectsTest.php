<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClassGroupSubjectsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    // ───── auth / role ─────

    public function test_unauthenticated_returns_401(): void
    {
        $cg = ClassGroup::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", ['subject_ids' => []])->assertUnauthorized();
    }

    public function test_agent_returns_403(): void
    {
        Sanctum::actingAs($this->agent());
        $cg = ClassGroup::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", ['subject_ids' => []])->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $cg = ClassGroup::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", ['subject_ids' => []])->assertForbidden();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $cg = ClassGroup::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", ['subject_ids' => []])->assertForbidden();
    }

    // ───── validation ─────

    public function test_validation_requires_subject_ids_key_present(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['subject_ids']);
    }

    public function test_validation_rejects_unknown_subject(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", ['subject_ids' => [9999]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['subject_ids.0']);
    }

    public function test_validation_rejects_duplicates_in_payload(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();
        $subject = Subject::factory()->create();
        $this->putJson("/api/class-groups/{$cg->id}/subjects", [
            'subject_ids' => [$subject->id, $subject->id],
        ])->assertUnprocessable();
    }

    // ───── happy paths ─────

    public function test_admin_attaches_subjects_to_class_group(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();
        $s1 = Subject::factory()->create();
        $s2 = Subject::factory()->create();

        $response = $this->putJson("/api/class-groups/{$cg->id}/subjects", [
            'subject_ids' => [$s1->id, $s2->id],
        ])->assertOk();

        $ids = collect($response->json('data.subjects'))->pluck('id')->sort()->values()->all();
        $this->assertEquals([$s1->id, $s2->id], $ids);

        $this->assertDatabaseHas('class_group_subject', ['class_group_id' => $cg->id, 'subject_id' => $s1->id]);
        $this->assertDatabaseHas('class_group_subject', ['class_group_id' => $cg->id, 'subject_id' => $s2->id]);
    }

    public function test_sync_replaces_previous_set(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();
        $oldSubject = Subject::factory()->create();
        $newSubject = Subject::factory()->create();
        $cg->subjects()->sync([$oldSubject->id]);

        $this->putJson("/api/class-groups/{$cg->id}/subjects", [
            'subject_ids' => [$newSubject->id],
        ])->assertOk();

        $this->assertDatabaseMissing('class_group_subject', ['class_group_id' => $cg->id, 'subject_id' => $oldSubject->id]);
        $this->assertDatabaseHas('class_group_subject', ['class_group_id' => $cg->id, 'subject_id' => $newSubject->id]);
    }

    public function test_empty_array_clears_all_subjects(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();
        $subject = Subject::factory()->create();
        $cg->subjects()->sync([$subject->id]);

        $this->putJson("/api/class-groups/{$cg->id}/subjects", ['subject_ids' => []])
            ->assertOk()
            ->assertJsonPath('data.subjects', []);
    }

    public function test_index_eager_loads_subjects(): void
    {
        $cg = ClassGroup::factory()->create();
        $subject = Subject::factory()->create();
        $cg->subjects()->sync([$subject->id]);
        Sanctum::actingAs($this->studentUser());

        $row = collect($this->getJson('/api/class-groups')->assertOk()->json('data'))
            ->firstWhere('id', $cg->id);
        $this->assertNotNull($row);
        $this->assertCount(1, $row['subjects']);
        $this->assertEquals($subject->id, $row['subjects'][0]['id']);
    }
}
