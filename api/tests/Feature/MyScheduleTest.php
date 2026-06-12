<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyScheduleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function studentInGroup(ClassGroup $group): Student
    {
        $student = Student::factory()->create();
        Enrollment::factory()->create(['student_id' => $student->id, 'class_group_id' => $group->id]);
        return $student;
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/schedule')->assertStatus(401);
    }

    public function test_admin_without_student_row_returns_404(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);

        $this->getJson('/api/me/schedule')->assertStatus(404);
    }

    public function test_returns_only_sessions_of_my_class_groups(): void
    {
        $myGroup = ClassGroup::factory()->create();
        $otherGroup = ClassGroup::factory()->create();
        $student = $this->studentInGroup($myGroup);

        // 2 sessions in my group within the default current-week window.
        CourseSession::factory()->count(2)->create([
            'class_group_id' => $myGroup->id,
            'session_date' => now()->addDay()->toDateString(),
        ]);
        // 3 sessions in another group — should NOT appear.
        CourseSession::factory()->count(3)->create([
            'class_group_id' => $otherGroup->id,
            'session_date' => now()->addDay()->toDateString(),
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/schedule')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_default_window_is_current_iso_week(): void
    {
        $group = ClassGroup::factory()->create();
        $student = $this->studentInGroup($group);

        // Last Monday — inside current week.
        CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->startOfWeek()->toDateString(),
        ]);
        // 2 weeks ago — outside.
        CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->subWeeks(2)->toDateString(),
        ]);
        // 2 weeks ahead — outside.
        CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->addWeeks(2)->toDateString(),
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/schedule')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_explicit_from_to_filter(): void
    {
        $group = ClassGroup::factory()->create();
        $student = $this->studentInGroup($group);

        CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => '2026-04-10',
        ]);
        CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => '2026-05-15',
        ]);
        $kept = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => '2026-06-20',
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/schedule?from=2026-06-01&to=2026-06-30')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $kept->id);
    }

    public function test_response_includes_subject_teacher_class_group_relations(): void
    {
        $group = ClassGroup::factory()->create();
        $student = $this->studentInGroup($group);
        $session = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->addDay()->toDateString(),
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/schedule')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'session_date', 'start_time', 'subject', 'teacher', 'class_group']],
            ])
            ->assertJsonPath('data.0.id', $session->id);
    }

    public function test_results_ordered_by_date_then_time(): void
    {
        $group = ClassGroup::factory()->create();
        $student = $this->studentInGroup($group);

        $a = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->addDay()->toDateString(),
            'start_time' => '14:00',
        ]);
        $b = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->addDay()->toDateString(),
            'start_time' => '08:00',
        ]);
        $c = CourseSession::factory()->create([
            'class_group_id' => $group->id,
            'session_date' => now()->addDays(2)->toDateString(),
            'start_time' => '10:00',
        ]);

        Sanctum::actingAs($student->user);

        $resp = $this->getJson('/api/me/schedule')->assertOk();
        $this->assertSame($b->id, $resp->json('data.0.id')); // earliest time on day 1
        $this->assertSame($a->id, $resp->json('data.1.id'));
        $this->assertSame($c->id, $resp->json('data.2.id'));
    }

    public function test_invalid_to_before_from_rejected(): void
    {
        $group = ClassGroup::factory()->create();
        $student = $this->studentInGroup($group);
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/schedule?from=2026-06-15&to=2026-06-01')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['to']);
    }
}
