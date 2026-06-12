<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Notifications\ExamScheduledNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ExamScheduledNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }

    private function payload(int $subjectId, int $teacherId, int $groupId, string $kind = 'exam'): array
    {
        return [
            'subject_id' => $subjectId,
            'teacher_id' => $teacherId,
            'class_group_id' => $groupId,
            'kind' => $kind,
            'session_date' => '2026-06-15',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'room' => 'A12',
        ];
    }

    public function test_creating_an_exam_session_notifies_enrolled_students(): void
    {
        Sanctum::actingAs($this->admin());
        $teacher = $this->teacher();
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();

        // Three students enrolled in this class.
        $studentUserA = User::factory()->create();
        $studentUserB = User::factory()->create();
        $studentA = Student::factory()->create(['user_id' => $studentUserA->id]);
        $studentB = Student::factory()->create(['user_id' => $studentUserB->id]);
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $group->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $group->id]);

        // One student in a DIFFERENT class — must NOT receive the notification.
        $studentUserOther = User::factory()->create();
        $studentOther = Student::factory()->create(['user_id' => $studentUserOther->id]);
        Enrollment::factory()->for($studentOther)->create();

        $this->postJson('/api/course-sessions', $this->payload($subject->id, $teacher->id, $group->id))
            ->assertCreated();

        Notification::assertSentTo($studentUserA, ExamScheduledNotification::class);
        Notification::assertSentTo($studentUserB, ExamScheduledNotification::class);
        Notification::assertNotSentTo($studentUserOther, ExamScheduledNotification::class);
    }

    public function test_creating_a_course_kind_session_does_not_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $teacher = $this->teacher();
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();
        $studentUser = User::factory()->create();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        $this->postJson(
            '/api/course-sessions',
            $this->payload($subject->id, $teacher->id, $group->id, kind: 'course'),
        )->assertCreated();

        Notification::assertNotSentTo($studentUser, ExamScheduledNotification::class);
    }

    public function test_promoting_a_session_to_exam_via_update_notifies(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $studentUser = User::factory()->create();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        $session = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'kind' => 'course',
        ]);

        $this->patchJson("/api/course-sessions/{$session->id}", ['kind' => 'exam'])
            ->assertOk();

        Notification::assertSentTo($studentUser, ExamScheduledNotification::class);
    }

    public function test_re_saving_an_exam_session_does_not_re_notify(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $studentUser = User::factory()->create();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        $session = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'kind' => 'exam',
        ]);

        $this->patchJson("/api/course-sessions/{$session->id}", ['room' => 'B22'])
            ->assertOk();

        Notification::assertNotSentTo($studentUser, ExamScheduledNotification::class);
    }

    public function test_payload_includes_subject_class_and_schedule(): void
    {
        Sanctum::actingAs($this->admin());
        $teacher = $this->teacher();
        $subject = Subject::factory()->create(['name' => 'Algorithmique']);
        $group = ClassGroup::factory()->create(['name' => 'L1-INFO-A']);
        $studentUser = User::factory()->create();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        $this->postJson('/api/course-sessions', $this->payload($subject->id, $teacher->id, $group->id))
            ->assertCreated();

        Notification::assertSentTo(
            $studentUser,
            ExamScheduledNotification::class,
            function (ExamScheduledNotification $notification) {
                $data = $notification->toDatabase($notification);
                return $data['type'] === 'exam_scheduled'
                    && $data['subject_name'] === 'Algorithmique'
                    && $data['class_group_name'] === 'L1-INFO-A'
                    && $data['session_date'] === '2026-06-15'
                    && $data['room'] === 'A12';
            },
        );
    }
}
