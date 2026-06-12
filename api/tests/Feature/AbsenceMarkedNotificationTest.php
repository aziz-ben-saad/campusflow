<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use App\Notifications\AbsenceMarkedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AbsenceMarkedNotificationTest extends TestCase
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
     * @return array{0: User, 1: Student}  the [user, student] pair, enrolled in $group.
     */
    private function studentUserEnrolledIn(ClassGroup $group): array
    {
        $u = User::factory()->create();
        $u->assignRole('student');
        $s = Student::factory()->create(['user_id' => $u->id]);
        Enrollment::factory()->for($s)->create(['class_group_id' => $group->id]);
        return [$u, $s];
    }

    private function pointe(int $sessionId, array $entries): \Illuminate\Testing\TestResponse
    {
        return $this->postJson("/api/course-sessions/{$sessionId}/attendance", [
            'absences' => $entries,
        ]);
    }

    public function test_marking_absent_sends_a_notification_to_that_student_only(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$userA, $studentA] = $this->studentUserEnrolledIn($group);
        [$userB, $studentB] = $this->studentUserEnrolledIn($group);
        $session = CourseSession::factory()->create(['class_group_id' => $group->id]);

        $this->pointe($session->id, [
            ['student_id' => $studentA->id, 'status' => 'absent'],
            ['student_id' => $studentB->id, 'status' => 'present'],
        ])->assertOk();

        Notification::assertSentTo($userA, AbsenceMarkedNotification::class);
        // present → no notification.
        Notification::assertNotSentTo($userB, AbsenceMarkedNotification::class);
    }

    public function test_marking_late_also_notifies(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);
        $session = CourseSession::factory()->create(['class_group_id' => $group->id]);

        $this->pointe($session->id, [
            ['student_id' => $student->id, 'status' => 'late'],
        ])->assertOk();

        Notification::assertSentTo($user, AbsenceMarkedNotification::class);
    }

    public function test_re_pointing_with_the_same_status_does_not_re_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);
        $session = CourseSession::factory()->create(['class_group_id' => $group->id]);

        // Pre-existing 'absent' row.
        Absence::factory()->create([
            'student_id' => $student->id,
            'course_session_id' => $session->id,
            'status' => 'absent',
        ]);

        $this->pointe($session->id, [
            ['student_id' => $student->id, 'status' => 'absent'],
        ])->assertOk();

        Notification::assertNotSentTo($user, AbsenceMarkedNotification::class);
    }

    public function test_correcting_present_to_absent_notifies(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);
        $session = CourseSession::factory()->create(['class_group_id' => $group->id]);

        Absence::factory()->create([
            'student_id' => $student->id,
            'course_session_id' => $session->id,
            'status' => 'present',
        ]);

        $this->pointe($session->id, [
            ['student_id' => $student->id, 'status' => 'absent'],
        ])->assertOk();

        Notification::assertSentTo($user, AbsenceMarkedNotification::class);
    }

    public function test_correcting_absent_back_to_present_does_not_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        [$user, $student] = $this->studentUserEnrolledIn($group);
        $session = CourseSession::factory()->create(['class_group_id' => $group->id]);

        Absence::factory()->create([
            'student_id' => $student->id,
            'course_session_id' => $session->id,
            'status' => 'absent',
        ]);

        $this->pointe($session->id, [
            ['student_id' => $student->id, 'status' => 'present'],
        ])->assertOk();

        Notification::assertNotSentTo($user, AbsenceMarkedNotification::class);
    }

    public function test_payload_carries_session_metadata_and_status(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create(['name' => 'L1-INFO-A']);
        [$user, $student] = $this->studentUserEnrolledIn($group);
        $session = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => '2026-06-15',
            'start_time' => '09:00',
            'end_time' => '11:00',
        ]);

        $this->pointe($session->id, [
            ['student_id' => $student->id, 'status' => 'absent'],
        ])->assertOk();

        Notification::assertSentTo(
            $user,
            AbsenceMarkedNotification::class,
            function (AbsenceMarkedNotification $notif) {
                $data = $notif->toDatabase($notif);
                return $data['type'] === 'absence_marked'
                    && $data['status'] === 'absent'
                    && $data['class_group_name'] === 'L1-INFO-A'
                    && $data['session_date'] === '2026-06-15';
            },
        );
    }
}
