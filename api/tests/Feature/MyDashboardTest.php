<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Justification;
use App\Models\News;
use App\Models\Student;
use App\Models\User;
use App\Notifications\EventCancelledNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function studentWithGroup(): array
    {
        $student = Student::factory()->create();
        $group = ClassGroup::factory()->create();
        Enrollment::factory()->create([
            'student_id' => $student->id,
            'class_group_id' => $group->id,
        ]);
        return [$student, $group];
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/dashboard')->assertStatus(401);
    }

    public function test_admin_without_student_row_returns_404(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);

        $this->getJson('/api/me/dashboard')->assertStatus(404);
    }

    public function test_response_structure_includes_all_sections(): void
    {
        [$student, ] = $this->studentWithGroup();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/dashboard')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'student' => ['id', 'name', 'student_number'],
                    'kpis' => [
                        'attendance_rate', 'absent_count', 'present_count', 'late_count',
                        'total_marks', 'pending_justifications', 'absences_without_justification',
                        'upcoming_registered_events', 'unread_notifications',
                    ],
                    'next_session',
                    'upcoming_sessions',
                    'suggested_events',
                    'latest_news',
                    'unread_notifications',
                    'computed_at',
                ],
            ]);
    }

    public function test_attendance_rate_computed_from_personal_absences(): void
    {
        [$student, $group] = $this->studentWithGroup();
        // 3 sessions with 2 present + 1 absent → 2/3 attendance.
        $sessions = CourseSession::factory()->count(3)->create(['class_group_id' => $group->id]);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[0]->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[1]->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[2]->id, 'status' => 'absent']);

        Sanctum::actingAs($student->user);

        $resp = $this->getJson('/api/me/dashboard')->assertOk();
        $this->assertEqualsWithDelta(2/3, $resp->json('data.kpis.attendance_rate'), 0.001);
        $this->assertSame(2, $resp->json('data.kpis.present_count'));
        $this->assertSame(1, $resp->json('data.kpis.absent_count'));
        $this->assertSame(3, $resp->json('data.kpis.total_marks'));
    }

    public function test_attendance_rate_is_null_when_no_marks_yet(): void
    {
        [$student, ] = $this->studentWithGroup();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/dashboard')
            ->assertOk()
            ->assertJsonPath('data.kpis.attendance_rate', null)
            ->assertJsonPath('data.kpis.total_marks', 0);
    }

    public function test_pending_justifications_counted_correctly(): void
    {
        [$student, $group] = $this->studentWithGroup();
        $sessions = CourseSession::factory()->count(3)->create(['class_group_id' => $group->id]);

        // 3 absent: 1 pending, 1 approved, 1 unsubmitted (should appear in absences_without_justification).
        $a1 = Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[0]->id, 'status' => 'absent']);
        $a2 = Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[1]->id, 'status' => 'absent']);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[2]->id, 'status' => 'absent']);

        Justification::factory()->create(['absence_id' => $a1->id, 'status' => 'pending']);
        Justification::factory()->create(['absence_id' => $a2->id, 'status' => 'approved']);

        Sanctum::actingAs($student->user);

        $resp = $this->getJson('/api/me/dashboard')->assertOk();
        $this->assertSame(1, $resp->json('data.kpis.pending_justifications'));
        $this->assertSame(1, $resp->json('data.kpis.absences_without_justification'));
    }

    public function test_next_session_returns_only_future_sessions_for_my_groups(): void
    {
        [$student, $group] = $this->studentWithGroup();
        $other = ClassGroup::factory()->create();

        // Past session for my group — excluded.
        CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->subDay()->toDateString(),
            'start_time' => '08:00',
        ]);
        // Future session for ANOTHER group — excluded.
        CourseSession::factory()->create([
            'class_group_id' => $other->id,
            'session_date' => now()->addDay()->toDateString(),
            'start_time' => '08:00',
        ]);
        // Future session for my group — should be the next_session.
        $expected = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->addDay()->toDateString(),
            'start_time' => '10:00',
            'end_time' => '12:00',
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/dashboard')
            ->assertOk()
            ->assertJsonPath('data.next_session.id', $expected->id);
    }

    public function test_upcoming_registered_events_count_excludes_cancelled_and_past(): void
    {
        [$student, ] = $this->studentWithGroup();

        // Future + active = counted.
        $eFuture = Event::factory()->create(['starts_at' => now()->addDays(5)]);
        EventRegistration::factory()->create(['event_id' => $eFuture->id, 'student_id' => $student->id, 'status' => 'active']);

        // Cancelled by staff — NOT counted (event.cancelled_at set).
        $eCancelled = Event::factory()->cancelled()->create(['starts_at' => now()->addDays(7)]);
        EventRegistration::factory()->create(['event_id' => $eCancelled->id, 'student_id' => $student->id, 'status' => 'active']);

        // Past = not counted.
        $ePast = Event::factory()->create(['starts_at' => now()->subDays(2)]);
        EventRegistration::factory()->create(['event_id' => $ePast->id, 'student_id' => $student->id, 'status' => 'active']);

        // Self-cancelled registration = not counted.
        $eOther = Event::factory()->create(['starts_at' => now()->addDays(3)]);
        EventRegistration::factory()->cancelled()->create(['event_id' => $eOther->id, 'student_id' => $student->id]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/dashboard')
            ->assertOk()
            ->assertJsonPath('data.kpis.upcoming_registered_events', 1);
    }

    public function test_suggested_events_excludes_already_registered(): void
    {
        [$student, ] = $this->studentWithGroup();

        // 3 future published events; student is already registered to one.
        $events = Event::factory()->count(3)->create(['starts_at' => now()->addDays(2)]);
        EventRegistration::factory()->create([
            'event_id' => $events[0]->id, 'student_id' => $student->id, 'status' => 'active',
        ]);

        Sanctum::actingAs($student->user);

        $resp = $this->getJson('/api/me/dashboard')->assertOk();
        $this->assertCount(2, $resp->json('data.suggested_events'));
        $ids = collect($resp->json('data.suggested_events'))->pluck('id');
        $this->assertFalse($ids->contains($events[0]->id));
    }

    public function test_unread_notifications_only_includes_user_unread(): void
    {
        [$student, ] = $this->studentWithGroup();
        $event = Event::factory()->create();

        // 3 notifs total, mark 1 as read.
        $student->user->notify(new EventCancelledNotification($event, 'r1'));
        $student->user->notify(new EventCancelledNotification($event, 'r2'));
        $student->user->notify(new EventCancelledNotification($event, 'r3'));
        $student->user->notifications()->first()->markAsRead();

        // Another student's notif should NOT leak.
        $other = Student::factory()->create();
        $other->user->notify(new EventCancelledNotification($event, 'leak'));

        Sanctum::actingAs($student->user);

        $resp = $this->getJson('/api/me/dashboard')->assertOk();
        $this->assertSame(2, $resp->json('data.kpis.unread_notifications'));
        $this->assertCount(2, $resp->json('data.unread_notifications'));
    }

    public function test_latest_news_only_published(): void
    {
        [$student, ] = $this->studentWithGroup();
        News::factory()->count(2)->create(); // published in factory default
        News::factory()->draft()->create();

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/dashboard')
            ->assertOk()
            ->assertJsonCount(2, 'data.latest_news');
    }
}
