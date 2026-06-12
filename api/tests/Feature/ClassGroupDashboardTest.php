<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClassGroupDashboardTest extends TestCase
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

    public function test_unauthenticated_returns_401(): void
    {
        $cg = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$cg->id}/dashboard")->assertUnauthorized();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $cg = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$cg->id}/dashboard")->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $cg = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$cg->id}/dashboard")->assertForbidden();
    }

    public function test_admin_sees_zeroed_dashboard_for_empty_class(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();

        $this->getJson("/api/class-groups/{$cg->id}/dashboard")
            ->assertOk()
            ->assertJsonPath('data.students_count', 0)
            ->assertJsonPath('data.sessions_total', 0)
            ->assertJsonPath('data.sessions_ahead', 0)
            ->assertJsonPath('data.attendance_30d.total_marks', 0)
            ->assertJsonPath('data.attendance_30d.rate_percent', null);
    }

    public function test_agent_sees_aggregated_metrics(): void
    {
        Sanctum::actingAs($this->agent());
        $cg = ClassGroup::factory()->create();

        // 3 students enrolled.
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        $studentC = Student::factory()->create();
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $cg->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $cg->id]);
        Enrollment::factory()->for($studentC)->create(['class_group_id' => $cg->id]);

        // 2 past sessions in the 30d window + 1 future session.
        $sessionPast1 = CourseSession::factory()->create([
            'class_group_id' => $cg->id,
            'session_date' => now()->subDays(5)->toDateString(),
        ]);
        $sessionPast2 = CourseSession::factory()->create([
            'class_group_id' => $cg->id,
            'session_date' => now()->subDays(10)->toDateString(),
        ]);
        CourseSession::factory()->create([
            'class_group_id' => $cg->id,
            'session_date' => now()->addDays(2)->toDateString(),
        ]);
        // One session way in the past — out of the 30d window.
        CourseSession::factory()->create([
            'class_group_id' => $cg->id,
            'session_date' => now()->subDays(60)->toDateString(),
        ]);

        // Marks on the 2 past 30d sessions: studentA 2× present, studentB 1× absent + 1× late, studentC 1× absent.
        Absence::factory()->create(['course_session_id' => $sessionPast1->id, 'student_id' => $studentA->id, 'status' => 'present']);
        Absence::factory()->create(['course_session_id' => $sessionPast2->id, 'student_id' => $studentA->id, 'status' => 'present']);
        Absence::factory()->create(['course_session_id' => $sessionPast1->id, 'student_id' => $studentB->id, 'status' => 'absent']);
        Absence::factory()->create(['course_session_id' => $sessionPast2->id, 'student_id' => $studentB->id, 'status' => 'late']);
        Absence::factory()->create(['course_session_id' => $sessionPast1->id, 'student_id' => $studentC->id, 'status' => 'absent']);

        $response = $this->getJson("/api/class-groups/{$cg->id}/dashboard")->assertOk();

        $response->assertJsonPath('data.students_count', 3)
            ->assertJsonPath('data.sessions_total', 4)
            ->assertJsonPath('data.sessions_ahead', 1)
            ->assertJsonPath('data.attendance_30d.present', 2)
            ->assertJsonPath('data.attendance_30d.absent', 2)
            ->assertJsonPath('data.attendance_30d.late', 1)
            ->assertJsonPath('data.attendance_30d.total_marks', 5)
            ->assertJsonPath('data.attendance_30d.sessions_in_window', 2);

        // Rate = (present + late) / total = 3/5 = 60%.
        $this->assertEquals(60.0, $response->json('data.attendance_30d.rate_percent'));
    }

    public function test_next_sessions_limited_to_5_and_only_future(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create();

        for ($i = 1; $i <= 7; $i++) {
            CourseSession::factory()->create([
                'class_group_id' => $cg->id,
                'session_date' => now()->addDays($i)->toDateString(),
            ]);
        }
        CourseSession::factory()->create([
            'class_group_id' => $cg->id,
            'session_date' => now()->subDays(1)->toDateString(),
        ]);

        $response = $this->getJson("/api/class-groups/{$cg->id}/dashboard")->assertOk();
        $next = $response->json('data.next_sessions');
        $this->assertCount(5, $next);
    }
}
