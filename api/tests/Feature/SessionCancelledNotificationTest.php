<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Notifications\SessionCancelledNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SessionCancelledNotificationTest extends TestCase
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

    public function test_destroying_a_session_notifies_enrolled_students(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $userA = $this->studentUserEnrolledIn($group);
        $userB = $this->studentUserEnrolledIn($group);
        $other = $this->studentUserEnrolledIn(ClassGroup::factory()->create());

        $session = CourseSession::factory()->create(['class_group_id' => $group->id]);

        $this->deleteJson("/api/course-sessions/{$session->id}")->assertNoContent();

        Notification::assertSentTo($userA, SessionCancelledNotification::class);
        Notification::assertSentTo($userB, SessionCancelledNotification::class);
        Notification::assertNotSentTo($other, SessionCancelledNotification::class);
    }

    public function test_destroying_a_session_with_no_enrolled_students_is_a_noop(): void
    {
        Sanctum::actingAs($this->admin());
        $session = CourseSession::factory()->create();

        $this->deleteJson("/api/course-sessions/{$session->id}")->assertNoContent();

        Notification::assertNothingSent();
    }

    public function test_payload_carries_the_pre_delete_snapshot(): void
    {
        Sanctum::actingAs($this->admin());
        $subject = Subject::factory()->create(['name' => 'Algorithmique']);
        $group = ClassGroup::factory()->create(['name' => 'L1-INFO-A']);
        $student = $this->studentUserEnrolledIn($group);

        $session = CourseSession::factory()->create([
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'session_date' => '2026-06-15',
            'start_time' => '08:30',
            'end_time' => '10:00',
            'kind' => 'course',
        ]);

        $this->deleteJson("/api/course-sessions/{$session->id}")->assertNoContent();

        Notification::assertSentTo(
            $student,
            SessionCancelledNotification::class,
            function (SessionCancelledNotification $notif) {
                $data = $notif->toDatabase($notif);
                return $data['type'] === 'session_cancelled'
                    && $data['subject_name'] === 'Algorithmique'
                    && $data['class_group_name'] === 'L1-INFO-A'
                    && $data['session_date'] === '2026-06-15'
                    && $data['kind'] === 'course';
            },
        );
    }
}
