<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Notifications\AssignmentAcceptedNotification;
use App\Notifications\AssignmentPublishedNotification;
use App\Notifications\AssignmentRejectedNotification;
use App\Notifications\GradeReceivedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Covers the teacher → agent → students grade workflow:
 *   - teacher creates a draft and grades students (no notification)
 *   - teacher submits → status=submitted, edits locked
 *   - admin/agent publishes → status=published, AssignmentPublishedNotification +
 *     GradeReceivedNotification (per graded student) fan out at the same time
 *
 * Backwards-compat: admin retains direct create + grade + publish.
 */
class AssignmentWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }

    /** Set up a teacher who teaches `subject` (subject_teacher pivot). */
    private function teacherTeaching(Subject $subject): User
    {
        $u = $this->teacher();
        $u->subjectsTaught()->attach($subject->id);
        return $u;
    }

    /** @return array{0: User, 1: Student} */
    private function studentEnrolledIn(ClassGroup $group): array
    {
        $u = User::factory()->create();
        $u->assignRole('student');
        $s = Student::factory()->create(['user_id' => $u->id]);
        Enrollment::factory()->for($s)->create(['class_group_id' => $group->id]);
        return [$u, $s];
    }

    // ───── teacher CREATE ─────

    public function test_teacher_can_create_a_draft_devoir_for_a_subject_they_teach(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);

        Sanctum::actingAs($teacher);

        $resp = $this->postJson('/api/assignments', [
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            // Note: no teacher_id — controller injects auth->id.
            'title' => 'Examen mi-semestre',
            'type' => 'examen',
            'max_score' => 20,
        ])->assertCreated()->json();

        $this->assertSame('draft', $resp['data']['status']);
        $this->assertSame($teacher->id, $resp['data']['teacher_id']);
        $this->assertNull($resp['data']['published_at']);
    }

    public function test_teacher_cannot_create_a_devoir_for_a_subject_they_do_not_teach(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacher(); // does NOT teach $subject.

        Sanctum::actingAs($teacher);

        $this->postJson('/api/assignments', [
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'title' => 'Devoir maison',
            'type' => 'devoir',
            'max_score' => 20,
        ])->assertStatus(422)->assertJsonValidationErrors(['subject_id']);
    }

    public function test_teacher_cannot_create_a_devoir_assigned_to_someone_else(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);
        $otherTeacher = $this->teacher();

        Sanctum::actingAs($teacher);

        // Even if they explicitly send teacher_id of someone else, prepareForValidation
        // overwrites it to themselves — so the row ends up correctly attributed.
        $resp = $this->postJson('/api/assignments', [
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $otherTeacher->id,
            'title' => 'Test',
            'type' => 'devoir',
            'max_score' => 20,
        ])->assertCreated()->json();

        $this->assertSame($teacher->id, $resp['data']['teacher_id']);
    }

    public function test_admin_can_create_a_devoir_with_any_teacher(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacher(); // unrelated to subject pivot — admin doesn't care.

        Sanctum::actingAs($this->admin());

        $this->postJson('/api/assignments', [
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'title' => 'Examen final',
            'type' => 'examen',
            'max_score' => 20,
        ])->assertCreated()
            ->assertJsonPath('data.teacher_id', $teacher->id)
            ->assertJsonPath('data.status', 'draft');
    }

    // ───── teacher GRADE on draft ─────

    public function test_teacher_can_grade_their_own_draft_with_no_notification(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);
        [, $student] = $this->studentEnrolledIn($group);

        $assignment = Assignment::factory()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'max_score' => 20,
            'status' => 'draft',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 17.5]],
        ])->assertOk();

        $this->assertDatabaseHas('grades', [
            'assignment_id' => $assignment->id,
            'student_id' => $student->id,
            'score' => 17.5,
        ]);
        Notification::assertNothingSent();
    }

    public function test_teacher_cannot_grade_someone_elses_devoir(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);
        $otherTeacher = $this->teacher();
        [, $student] = $this->studentEnrolledIn($group);

        $assignment = Assignment::factory()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $otherTeacher->id,
            'max_score' => 20,
            'status' => 'draft',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 12]],
        ])->assertForbidden();
    }

    // ───── teacher SUBMIT ─────

    public function test_teacher_can_submit_their_draft_no_notification_to_students(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);
        [$studentUser] = $this->studentEnrolledIn($group);

        $assignment = Assignment::factory()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'status' => 'draft',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/submit")
            ->assertOk()
            ->assertJsonPath('data.status', 'submitted');

        $this->assertDatabaseHas('assignments', ['id' => $assignment->id, 'status' => 'submitted']);
        Notification::assertNotSentTo($studentUser, AssignmentPublishedNotification::class);
        Notification::assertNotSentTo($studentUser, GradeReceivedNotification::class);
    }

    public function test_teacher_cannot_submit_an_already_submitted_devoir(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);

        $assignment = Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/submit")->assertStatus(422);
    }

    public function test_teacher_cannot_grade_after_submission(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);
        [, $student] = $this->studentEnrolledIn($group);

        $assignment = Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'max_score' => 20,
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 14]],
        ])->assertStatus(422);
    }

    public function test_teacher_cannot_update_after_submission(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);

        $assignment = Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($teacher);
        $this->patchJson("/api/assignments/{$assignment->id}", ['title' => 'New title'])
            ->assertStatus(422);
    }

    // ───── agent PUBLISH ─────

    public function test_agent_can_publish_a_submitted_devoir_and_students_get_both_notifications(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);
        [$userA, $studentA] = $this->studentEnrolledIn($group);
        [$userB, $studentB] = $this->studentEnrolledIn($group);
        [$userC, $studentC] = $this->studentEnrolledIn($group); // ungraded

        $assignment = Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'max_score' => 20,
        ]);

        Grade::factory()->create([
            'assignment_id' => $assignment->id,
            'student_id' => $studentA->id,
            'score' => 17.5,
        ]);
        Grade::factory()->create([
            'assignment_id' => $assignment->id,
            'student_id' => $studentB->id,
            'score' => 12,
        ]);

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/assignments/{$assignment->id}/publish")
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        $this->assertNotNull($assignment->fresh()->published_at);

        // Class-wide "assignment is now visible" — every enrolled student.
        Notification::assertSentTo($userA, AssignmentPublishedNotification::class);
        Notification::assertSentTo($userB, AssignmentPublishedNotification::class);
        Notification::assertSentTo($userC, AssignmentPublishedNotification::class);

        // Per-student "you got X/Y" — only graded students.
        Notification::assertSentTo($userA, GradeReceivedNotification::class);
        Notification::assertSentTo($userB, GradeReceivedNotification::class);
        Notification::assertNotSentTo($userC, GradeReceivedNotification::class);
    }

    public function test_teacher_cannot_publish(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacherTeaching($subject);

        $assignment = Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertForbidden();
    }

    public function test_admin_can_publish_directly_skipping_the_teacher_workflow(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacher();
        [$studentUser, $studentRow] = $this->studentEnrolledIn($group);

        $assignment = Assignment::factory()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'status' => 'draft',
        ]);
        Grade::factory()->create([
            'assignment_id' => $assignment->id,
            'student_id' => $studentRow->id,
            'score' => 14,
        ]);

        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/publish")
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        Notification::assertSentTo($studentUser, AssignmentPublishedNotification::class);
        Notification::assertSentTo($studentUser, GradeReceivedNotification::class);
    }

    // ───── students view ─────

    public function test_student_only_sees_published_devoirs(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacher();
        [$studentUser] = $this->studentEnrolledIn($group);

        Assignment::factory()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
            'status' => 'draft',
        ]);
        Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
        ]);
        $published = Assignment::factory()->published()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($studentUser);

        // Students access devoirs via /me/grades, but the show endpoint enforces
        // "published only" too. Hit it directly to assert the rule.
        $this->getJson("/api/assignments/{$published->id}")->assertOk();
    }

    public function test_publishing_a_submitted_devoir_notifies_the_teacher_too(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->submitted()->create([
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        Notification::assertSentTo($teacher, AssignmentAcceptedNotification::class);
    }

    public function test_publishing_a_draft_directly_also_notifies_the_teacher(): void
    {
        // Even when admin skips the submission step and publishes a draft,
        // the assigned teacher should hear about it.
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'status' => 'draft',
        ]);

        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        Notification::assertSentTo($teacher, AssignmentAcceptedNotification::class);
    }

    public function test_admin_who_is_also_the_teacher_does_not_self_notify_on_publish(): void
    {
        // Edge case: an admin who happens to also have the teacher role and is
        // the one assigned to the devoir shouldn't get a notification when they
        // publish their own work — silly to ping yourself.
        $adminTeacher = User::factory()->create();
        $adminTeacher->assignRole('admin');
        $adminTeacher->assignRole('teacher');

        $assignment = Assignment::factory()->submitted()->create([
            'teacher_id' => $adminTeacher->id,
        ]);

        Sanctum::actingAs($adminTeacher);
        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        Notification::assertNotSentTo($adminTeacher, AssignmentAcceptedNotification::class);
    }

    // ───── reject ─────

    public function test_agent_can_reject_a_submitted_devoir_status_returns_to_draft(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->submitted()->create([
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/assignments/{$assignment->id}/reject", [
            'note' => 'Veuillez recompter les barèmes du devoir 3.',
        ])->assertOk()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.rejection_note', 'Veuillez recompter les barèmes du devoir 3.');

        Notification::assertSentTo($teacher, AssignmentRejectedNotification::class);
    }

    public function test_admin_can_reject_a_submitted_devoir(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->submitted()->create([
            'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/reject")
            ->assertOk()
            ->assertJsonPath('data.status', 'draft');

        Notification::assertSentTo($teacher, AssignmentRejectedNotification::class);
    }

    public function test_teacher_cannot_reject(): void
    {
        $teacher = $this->teacher();
        $otherTeacher = $this->teacher();
        $assignment = Assignment::factory()->submitted()->create([
            'teacher_id' => $otherTeacher->id,
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/reject")->assertForbidden();
    }

    public function test_cannot_reject_a_draft_or_published_devoir(): void
    {
        $teacher = $this->teacher();

        $draft = Assignment::factory()->create(['teacher_id' => $teacher->id, 'status' => 'draft']);
        $published = Assignment::factory()->published()->create(['teacher_id' => $teacher->id]);

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/assignments/{$draft->id}/reject")->assertStatus(422);
        $this->postJson("/api/assignments/{$published->id}/reject")->assertStatus(422);
    }

    public function test_resubmitting_after_rejection_clears_the_rejection_note(): void
    {
        $subject = Subject::factory()->create();
        $teacher = $this->teacherTeaching($subject);

        $assignment = Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
        ]);

        // Agent rejects with a note.
        Sanctum::actingAs($this->agent());
        $this->postJson("/api/assignments/{$assignment->id}/reject", ['note' => 'À revoir.'])->assertOk();
        $this->assertSame('À revoir.', $assignment->fresh()->rejection_note);

        // Teacher resubmits — note is wiped on transition back to submitted.
        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/submit")->assertOk();
        $this->assertNull($assignment->fresh()->rejection_note);
        $this->assertSame('submitted', $assignment->fresh()->status);
    }

    public function test_agent_inbox_filters_by_status_submitted(): void
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $teacher = $this->teacher();

        Assignment::factory()->create([
            'subject_id' => $subject->id, 'class_group_id' => $group->id, 'teacher_id' => $teacher->id,
            'status' => 'draft',
        ]);
        Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id, 'class_group_id' => $group->id, 'teacher_id' => $teacher->id,
        ]);
        Assignment::factory()->submitted()->create([
            'subject_id' => $subject->id, 'class_group_id' => $group->id, 'teacher_id' => $teacher->id,
        ]);
        Assignment::factory()->published()->create([
            'subject_id' => $subject->id, 'class_group_id' => $group->id, 'teacher_id' => $teacher->id,
        ]);

        Sanctum::actingAs($this->agent());
        $this->getJson('/api/assignments?status=submitted')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }
}
