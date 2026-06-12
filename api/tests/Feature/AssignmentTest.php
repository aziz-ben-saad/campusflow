<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AssignmentTest extends TestCase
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

    private function payload(array $overrides = []): array
    {
        $teacher = $overrides['teacher_id'] ?? $this->teacher()->id;
        unset($overrides['teacher_id']);

        return array_merge([
            'subject_id' => Subject::factory()->create()->id,
            'class_group_id' => ClassGroup::factory()->create()->id,
            'teacher_id' => $teacher,
            'title' => 'Contrôle Chapitre 1',
            'type' => 'controle',
            'max_score' => 20,
            'due_date' => '2026-06-15',
            'description' => 'Premier contrôle.',
        ], $overrides);
    }

    // ===== STORE =====

    public function test_unauthenticated_cannot_create(): void
    {
        $this->postJson('/api/assignments', [])->assertUnauthorized();
    }

    public function test_student_cannot_create(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->postJson('/api/assignments', $this->payload())->assertForbidden();
    }

    public function test_agent_cannot_create_assignment(): void
    {
        // Agent doesn't author devoirs — only publishes them. Teacher authoring
        // (and the subject_teacher pivot guard) is covered in AssignmentWorkflowTest.
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/assignments', $this->payload())->assertForbidden();
    }

    public function test_admin_can_create_assignment_assigning_a_teacher(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/assignments', $this->payload(['teacher_id' => $teacher->id]))
            ->assertCreated()
            ->assertJsonPath('data.teacher_id', $teacher->id)
            ->assertJsonPath('data.is_published', false);
    }

    public function test_store_rejects_non_teacher_user_for_teacher_id(): void
    {
        $nonTeacher = $this->studentUser();
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/assignments', $this->payload(['teacher_id' => $nonTeacher->id]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_id']);
    }

    public function test_validation_rejects_invalid_type_and_negative_max_score(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/assignments', $this->payload(['type' => 'foo', 'max_score' => -1]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['type', 'max_score']);
    }

    // ===== INDEX =====

    public function test_teacher_only_sees_their_own_assignments(): void
    {
        $teacher = $this->teacher();
        Assignment::factory()->count(2)->create(['teacher_id' => $teacher->id]);
        Assignment::factory()->count(3)->create();
        Sanctum::actingAs($teacher);

        $this->getJson('/api/assignments')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_admin_sees_all(): void
    {
        Assignment::factory()->count(5)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/assignments')->assertOk()->assertJsonCount(5, 'data');
    }

    // ===== UPDATE / DESTROY =====

    public function test_agent_cannot_update_an_assignment(): void
    {
        // Agent only publishes — they can't tamper with the content.
        $assignment = Assignment::factory()->create();
        Sanctum::actingAs($this->agent());
        $this->patchJson("/api/assignments/{$assignment->id}", ['title' => 'Hack'])->assertForbidden();
    }

    public function test_admin_can_update_assignment(): void
    {
        $assignment = Assignment::factory()->create();
        Sanctum::actingAs($this->admin());
        $this->patchJson("/api/assignments/{$assignment->id}", ['title' => 'Nouveau'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Nouveau');
    }

    public function test_admin_can_delete_assignment(): void
    {
        $assignment = Assignment::factory()->create();
        Sanctum::actingAs($this->admin());
        $this->deleteJson("/api/assignments/{$assignment->id}")->assertNoContent();
    }

    // ===== BULK GRADE =====

    public function test_admin_can_bulk_grade(): void
    {
        $group = ClassGroup::factory()->create();
        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
        ]);
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $group->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $group->id]);

        Sanctum::actingAs($this->admin());

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [
                ['student_id' => $studentA->id, 'score' => 17.5, 'comment' => 'Bon travail'],
                ['student_id' => $studentB->id, 'score' => 12, 'comment' => null],
            ],
        ])->assertOk()->assertJsonPath('data.processed', 2);

        $this->assertDatabaseHas('grades', [
            'assignment_id' => $assignment->id,
            'student_id' => $studentA->id,
            'score' => '17.50',
        ]);
    }

    public function test_bulk_grade_rejects_score_above_max(): void
    {
        $group = ClassGroup::factory()->create();
        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
        ]);
        $student = Student::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        Sanctum::actingAs($this->admin());

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 25]],
        ])->assertUnprocessable()->assertJsonValidationErrors(['grades']);
    }

    public function test_bulk_grade_rejects_student_outside_group(): void
    {
        $assignment = Assignment::factory()->create();
        $outsider = Student::factory()->create();

        Sanctum::actingAs($this->admin());

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $outsider->id, 'score' => 15]],
        ])->assertUnprocessable()->assertJsonValidationErrors(['grades']);
    }

    public function test_bulk_grade_is_idempotent(): void
    {
        $group = ClassGroup::factory()->create();
        $assignment = Assignment::factory()->create(['class_group_id' => $group->id]);
        $student = Student::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        Sanctum::actingAs($this->admin());

        $payload = ['grades' => [['student_id' => $student->id, 'score' => 14]]];
        $this->postJson("/api/assignments/{$assignment->id}/grades", $payload)->assertOk();
        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 16]],
        ])->assertOk();

        $this->assertSame(1, Grade::query()->where('assignment_id', $assignment->id)->count());
        $this->assertEquals('16.00', Grade::query()->first()->score);
    }

    // ===== PUBLISH =====

    public function test_teacher_cannot_publish(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create(['teacher_id' => $teacher->id]);
        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertForbidden();
    }

    public function test_admin_publish_flips_published_at(): void
    {
        $assignment = Assignment::factory()->create(['published_at' => null]);
        Sanctum::actingAs($this->admin());

        $this->postJson("/api/assignments/{$assignment->id}/publish")
            ->assertOk()
            ->assertJsonPath('data.is_published', true);

        $this->postJson("/api/assignments/{$assignment->id}/publish", ['unpublish' => true])
            ->assertOk()
            ->assertJsonPath('data.is_published', false);
    }

    // ===== STUDENT VIEW =====

    public function test_enrolled_student_sees_only_published_assignment_detail(): void
    {
        $studentUser = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        $assignment = Assignment::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $assignment->class_group_id]);

        Sanctum::actingAs($studentUser);

        // Draft → 403
        $this->getJson("/api/assignments/{$assignment->id}")->assertForbidden();

        $assignment->update(['published_at' => now()]);
        $this->getJson("/api/assignments/{$assignment->id}")->assertOk();
    }

    public function test_my_grades_returns_only_published_grades(): void
    {
        $studentUser = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);

        $publishedAssignment = Assignment::factory()->published()->create();
        $draftAssignment = Assignment::factory()->create(['published_at' => null]);
        Grade::factory()->create(['assignment_id' => $publishedAssignment->id, 'student_id' => $student->id, 'score' => 15]);
        Grade::factory()->create(['assignment_id' => $draftAssignment->id, 'student_id' => $student->id, 'score' => 17]);

        Sanctum::actingAs($studentUser);

        $response = $this->getJson('/api/me/grades')->assertOk();
        $this->assertCount(1, $response->json('data'));
        $this->assertEquals('15.00', $response->json('data.0.score'));
    }
}
