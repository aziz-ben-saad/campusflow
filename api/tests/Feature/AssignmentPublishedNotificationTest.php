<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use App\Notifications\AssignmentPublishedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AssignmentPublishedNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function studentUserEnrolledIn(ClassGroup $group): User
    {
        $u = User::factory()->create();
        $u->assignRole('student');
        $student = Student::factory()->create(['user_id' => $u->id]);
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);
        return $u;
    }

    public function test_publishing_a_draft_notifies_enrolled_students(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $userA = $this->studentUserEnrolledIn($group);
        $userB = $this->studentUserEnrolledIn($group);
        $unrelated = User::factory()->create();
        $unrelated->assignRole('student');

        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'published_at' => null,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        Notification::assertSentTo($userA, AssignmentPublishedNotification::class);
        Notification::assertSentTo($userB, AssignmentPublishedNotification::class);
        Notification::assertNotSentTo($unrelated, AssignmentPublishedNotification::class);
    }

    public function test_re_publishing_already_published_does_not_re_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $student = $this->studentUserEnrolledIn($group);
        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'published_at' => now()->subDay(),
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        Notification::assertNotSentTo($student, AssignmentPublishedNotification::class);
    }

    public function test_unpublishing_does_not_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $student = $this->studentUserEnrolledIn($group);
        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'published_at' => now()->subDay(),
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/publish", ['unpublish' => true])->assertOk();

        Notification::assertNotSentTo($student, AssignmentPublishedNotification::class);
    }

    public function test_publish_on_class_with_no_students_does_not_fan_out_to_students(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'published_at' => null,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        // No students → no AssignmentPublishedNotification fan-out. The teacher
        // does receive an AssignmentAcceptedNotification — that path is asserted
        // in AssignmentWorkflowTest::test_publishing_a_draft_directly_also_notifies_the_teacher.
        Notification::assertNothingSentTo($this->admin());
    }

    public function test_payload_carries_assignment_metadata(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create(['name' => 'L2-INFO-A']);
        $student = $this->studentUserEnrolledIn($group);

        $assignment = Assignment::factory()->create([
            'class_group_id' => $group->id,
            'title' => 'Examen mi-semestre',
            'type' => 'examen',
            'max_score' => 20,
            'due_date' => '2026-06-15',
            'published_at' => null,
        ]);

        $this->postJson("/api/assignments/{$assignment->id}/publish")->assertOk();

        Notification::assertSentTo(
            $student,
            AssignmentPublishedNotification::class,
            function (AssignmentPublishedNotification $notification) {
                $data = $notification->toDatabase($notification);
                return $data['type'] === 'assignment_published'
                    && $data['assignment_title'] === 'Examen mi-semestre'
                    && $data['assignment_type'] === 'examen'
                    && $data['class_group_name'] === 'L2-INFO-A'
                    && $data['due_date'] === '2026-06-15'
                    && $data['max_score'] === 20.0;
            },
        );
    }
}
