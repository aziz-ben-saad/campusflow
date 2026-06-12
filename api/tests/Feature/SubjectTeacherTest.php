<?php

namespace Tests\Feature;

use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubjectTeacherTest extends TestCase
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
        $subject = Subject::factory()->create();
        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => []])
            ->assertUnauthorized();
    }

    public function test_agent_returns_403(): void
    {
        Sanctum::actingAs($this->agent());
        $subject = Subject::factory()->create();
        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => []])
            ->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $subject = Subject::factory()->create();
        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => []])
            ->assertForbidden();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $subject = Subject::factory()->create();
        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => []])
            ->assertForbidden();
    }

    // ───── validation ─────

    public function test_validation_requires_teacher_ids_key(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $this->putJson("/api/subjects/{$subject->id}/teachers", [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_ids']);
    }

    public function test_validation_rejects_non_existent_user(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => [9999]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_ids.0']);
    }

    public function test_validation_rejects_user_without_teacher_role(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $student = $this->studentUser();
        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => [$student->id]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_ids.0']);
    }

    public function test_validation_rejects_duplicates_in_payload(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $teacher = $this->teacher();
        $this->putJson("/api/subjects/{$subject->id}/teachers", [
            'teacher_ids' => [$teacher->id, $teacher->id],
        ])->assertUnprocessable();
    }

    // ───── happy path ─────

    public function test_admin_attaches_teachers_to_subject(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $t1 = $this->teacher();
        $t2 = $this->teacher();

        $response = $this->putJson("/api/subjects/{$subject->id}/teachers", [
            'teacher_ids' => [$t1->id, $t2->id],
        ])->assertOk();

        $teacherIds = collect($response->json('data.teachers'))->pluck('id')->sort()->values()->all();
        $this->assertEquals([$t1->id, $t2->id], $teacherIds);

        $this->assertDatabaseHas('subject_teacher', ['subject_id' => $subject->id, 'teacher_id' => $t1->id]);
        $this->assertDatabaseHas('subject_teacher', ['subject_id' => $subject->id, 'teacher_id' => $t2->id]);
    }

    public function test_sync_replaces_previous_set(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $oldTeacher = $this->teacher();
        $newTeacher = $this->teacher();

        // First sync.
        $subject->teachers()->sync([$oldTeacher->id]);
        $this->assertDatabaseHas('subject_teacher', ['subject_id' => $subject->id, 'teacher_id' => $oldTeacher->id]);

        // Sync replaces.
        $this->putJson("/api/subjects/{$subject->id}/teachers", [
            'teacher_ids' => [$newTeacher->id],
        ])->assertOk();

        $this->assertDatabaseMissing('subject_teacher', ['subject_id' => $subject->id, 'teacher_id' => $oldTeacher->id]);
        $this->assertDatabaseHas('subject_teacher', ['subject_id' => $subject->id, 'teacher_id' => $newTeacher->id]);
    }

    public function test_empty_array_clears_all_teachers(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create();
        $teacher = $this->teacher();
        $subject->teachers()->sync([$teacher->id]);

        $this->putJson("/api/subjects/{$subject->id}/teachers", ['teacher_ids' => []])
            ->assertOk()
            ->assertJsonPath('data.teachers', []);

        $this->assertDatabaseMissing('subject_teacher', ['subject_id' => $subject->id]);
    }

    public function test_index_includes_teachers_eager_loaded(): void
    {
        $subject = Subject::factory()->create();
        $teacher = $this->teacher();
        $subject->teachers()->sync([$teacher->id]);

        Sanctum::actingAs($this->studentUser());
        $response = $this->getJson('/api/subjects')->assertOk();

        $row = collect($response->json('data'))->firstWhere('id', $subject->id);
        $this->assertNotNull($row);
        $this->assertCount(1, $row['teachers']);
        $this->assertEquals($teacher->id, $row['teachers'][0]['id']);
    }
}
