<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Student;
use App\Models\User;
use App\Notifications\GradeReceivedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GradeReceivedNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }

    /**
     * @return array{0: User, 1: Student}
     */
    private function studentUserEnrolledIn(ClassGroup $group): array
    {
        $u = User::factory()->create();
        $u->assignRole('student');
        $s = Student::factory()->create(['user_id' => $u->id]);
        Enrollment::factory()->for($s)->create(['class_group_id' => $group->id]);
        return [$u, $s];
    }

    public function test_grading_a_published_assignment_notifies_each_graded_student(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$userA, $studentA] = $this->studentUserEnrolledIn($group);
        [$userB, $studentB] = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->published()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [
                ['student_id' => $studentA->id, 'score' => 17.5],
                ['student_id' => $studentB->id, 'score' => 12],
            ],
        ])->assertOk();

        Notification::assertSentTo($userA, GradeReceivedNotification::class);
        Notification::assertSentTo($userB, GradeReceivedNotification::class);
    }

    public function test_grading_a_draft_assignment_does_not_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
            'published_at' => null,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 15]],
        ])->assertOk();

        Notification::assertNotSentTo($user, GradeReceivedNotification::class);
    }

    public function test_re_saving_with_the_same_score_does_not_re_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->published()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
        ]);

        Grade::factory()->create([
            'assignment_id' => $assignment->id,
            'student_id' => $student->id,
            'score' => 14,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 14]],
        ])->assertOk();

        Notification::assertNotSentTo($user, GradeReceivedNotification::class);
    }

    public function test_changing_an_existing_score_re_notifies(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->published()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
        ]);

        Grade::factory()->create([
            'assignment_id' => $assignment->id,
            'student_id' => $student->id,
            'score' => 14,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 17]],
        ])->assertOk();

        Notification::assertSentTo($user, GradeReceivedNotification::class);
    }

    public function test_clearing_a_score_to_null_does_not_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->published()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
        ]);

        Grade::factory()->create([
            'assignment_id' => $assignment->id,
            'student_id' => $student->id,
            'score' => 14,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => null]],
        ])->assertOk();

        Notification::assertNotSentTo($user, GradeReceivedNotification::class);
    }

    public function test_payload_carries_score_and_assignment_metadata(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create(['name' => 'L2-INFO-A']);
        [$user, $student] = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->published()->create([
            'class_group_id' => $group->id,
            'max_score' => 20,
            'title' => 'Examen mi-semestre',
            'type' => 'examen',
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/grades", [
            'grades' => [['student_id' => $student->id, 'score' => 17.5, 'comment' => 'Bon travail']],
        ])->assertOk();

        Notification::assertSentTo(
            $user,
            GradeReceivedNotification::class,
            function (GradeReceivedNotification $n) {
                $data = $n->toDatabase($n);
                return $data['type'] === 'grade_received'
                    && $data['assignment_title'] === 'Examen mi-semestre'
                    && $data['class_group_name'] === 'L2-INFO-A'
                    && $data['score'] === 17.5
                    && $data['max_score'] === 20.0
                    && $data['comment'] === 'Bon travail';
            },
        );
    }
}
