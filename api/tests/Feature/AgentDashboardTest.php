<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Event;
use App\Models\Justification;
use App\Models\Level;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AgentDashboardTest extends TestCase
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
        $this->getJson('/api/dashboards/agent')->assertUnauthorized();
    }

    public function test_student_is_forbidden(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->getJson('/api/dashboards/agent')->assertForbidden();
    }

    public function test_teacher_is_forbidden(): void
    {
        Sanctum::actingAs($this->teacher());
        $this->getJson('/api/dashboards/agent')->assertForbidden();
    }

    public function test_admin_can_access(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/dashboards/agent')->assertOk();
    }

    public function test_agent_can_access(): void
    {
        Sanctum::actingAs($this->agent());
        $this->getJson('/api/dashboards/agent')->assertOk();
    }

    public function test_payload_structure(): void
    {
        Sanctum::actingAs($this->agent());

        $this->getJson('/api/dashboards/agent')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'stats' => [
                        'students_total',
                        'pending_justifications',
                        'enrollments_without_group',
                        'upcoming_events',
                    ],
                    'pending_justifications',
                    'enrollments_without_group',
                    'upcoming_events',
                ],
            ]);
    }

    public function test_stats_counts_are_accurate(): void
    {
        // 3 students, 2 pending justifs, 1 group-less enrollment, 1 future event.
        Student::factory()->count(3)->create();

        $session = CourseSession::factory()->create();
        for ($i = 0; $i < 2; $i++) {
            $absence = Absence::factory()->create([
                'student_id' => Student::factory()->create()->id,
                'course_session_id' => $session->id,
            ]);
            Justification::factory()->create(['absence_id' => $absence->id, 'status' => 'pending']);
        }
        // Approved one — should NOT count.
        $absenceApproved = Absence::factory()->create([
            'student_id' => Student::factory()->create()->id,
            'course_session_id' => $session->id,
        ]);
        Justification::factory()->create(['absence_id' => $absenceApproved->id, 'status' => 'approved']);

        $student = Student::factory()->create();
        Enrollment::factory()->for($student)->create([
            'class_group_id' => null,
            'status' => 'enrolled',
        ]);

        Event::factory()->create([
            'starts_at' => now()->addDays(5),
            'published_at' => now()->subDay(),
            'cancelled_at' => null,
        ]);
        // Past event — should NOT count.
        Event::factory()->create([
            'starts_at' => now()->subDays(5),
            'published_at' => now()->subDays(10),
        ]);

        Sanctum::actingAs($this->agent());

        $response = $this->getJson('/api/dashboards/agent')->assertOk();
        $stats = $response->json('data.stats');

        // students_total counts ALL students created (3 explicit + 3 from absences/enrollment).
        $this->assertGreaterThanOrEqual(3, $stats['students_total']);
        $this->assertSame(2, $stats['pending_justifications']);
        $this->assertSame(1, $stats['enrollments_without_group']);
        $this->assertSame(1, $stats['upcoming_events']);
    }

    public function test_pending_justifications_are_limited_and_oldest_first(): void
    {
        $session = CourseSession::factory()->create();
        for ($i = 0; $i < 7; $i++) {
            $absence = Absence::factory()->create(['course_session_id' => $session->id]);
            Justification::factory()->create([
                'absence_id' => $absence->id,
                'status' => 'pending',
                'created_at' => now()->subHours(7 - $i),
            ]);
        }

        Sanctum::actingAs($this->agent());

        $response = $this->getJson('/api/dashboards/agent')->assertOk();
        $list = $response->json('data.pending_justifications');

        $this->assertCount(5, $list);
        $this->assertSame('pending', Justification::find($list[0]['id'])->status);
        // Oldest pending should be first.
        $this->assertLessThanOrEqual(
            $list[1]['created_at'],
            $list[0]['created_at'],
        );
    }

    public function test_enrollment_payload_lists_eligible_class_groups(): void
    {
        $year = AcademicYear::factory()->create();
        $dept = Department::factory()->create();
        $level = Level::factory()->create();

        // Eligible groups for (year, dept, level, no specialty).
        $matchA = ClassGroup::factory()->create([
            'academic_year_id' => $year->id,
            'department_id' => $dept->id,
            'level_id' => $level->id,
            'specialty_id' => null,
            'name' => 'L1-INFO-A',
        ]);
        $matchB = ClassGroup::factory()->create([
            'academic_year_id' => $year->id,
            'department_id' => $dept->id,
            'level_id' => $level->id,
            'specialty_id' => null,
            'name' => 'L1-INFO-B',
        ]);
        // NON-eligible: different department.
        ClassGroup::factory()->create([
            'academic_year_id' => $year->id,
            'department_id' => Department::factory(),
            'level_id' => $level->id,
            'specialty_id' => null,
        ]);
        // NON-eligible: different academic year.
        ClassGroup::factory()->create([
            'academic_year_id' => AcademicYear::factory(),
            'department_id' => $dept->id,
            'level_id' => $level->id,
            'specialty_id' => null,
        ]);

        Enrollment::factory()->create([
            'academic_year_id' => $year->id,
            'department_id' => $dept->id,
            'level_id' => $level->id,
            'specialty_id' => null,
            'class_group_id' => null,
            'status' => 'enrolled',
            'student_id' => Student::factory(),
        ]);

        Sanctum::actingAs($this->agent());

        $response = $this->getJson('/api/dashboards/agent')->assertOk();
        $eligible = $response->json('data.enrollments_without_group.0.eligible_groups');

        $this->assertCount(2, $eligible);
        $names = collect($eligible)->pluck('name')->all();
        $this->assertContains($matchA->name, $names);
        $this->assertContains($matchB->name, $names);
    }

    public function test_enrollments_without_group_only_shows_groupless_enrolled(): void
    {
        $year = AcademicYear::factory()->create();
        $dept = Department::factory()->create();
        $level = Level::factory()->create();
        $group = ClassGroup::factory()->create();

        // 2 group-less + 1 with group + 1 cancelled — only the 2 group-less enrolled should show.
        $payload = [
            'academic_year_id' => $year->id,
            'department_id' => $dept->id,
            'level_id' => $level->id,
            'status' => 'enrolled',
        ];
        Enrollment::factory()->create(array_merge($payload, ['class_group_id' => null, 'student_id' => Student::factory()]));
        Enrollment::factory()->create(array_merge($payload, ['class_group_id' => null, 'student_id' => Student::factory()]));
        Enrollment::factory()->create(array_merge($payload, ['class_group_id' => $group->id, 'student_id' => Student::factory()]));
        Enrollment::factory()->create(array_merge($payload, ['class_group_id' => null, 'status' => 'cancelled', 'student_id' => Student::factory()]));

        Sanctum::actingAs($this->agent());

        $response = $this->getJson('/api/dashboards/agent')->assertOk();
        $this->assertSame(2, $response->json('data.stats.enrollments_without_group'));
        $this->assertCount(2, $response->json('data.enrollments_without_group'));
    }
}
