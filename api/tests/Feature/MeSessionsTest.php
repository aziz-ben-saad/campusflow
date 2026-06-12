<?php

namespace Tests\Feature;

use App\Models\CourseSession;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MeSessionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function teacher(): User
    {
        return tap(User::factory()->create())->assignRole('teacher');
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/sessions')->assertStatus(401);
    }

    public function test_teacher_only_sees_their_own_sessions(): void
    {
        $teacherA = $this->teacher();
        $teacherB = $this->teacher();
        CourseSession::factory()->count(2)->create(['teacher_id' => $teacherA->id]);
        CourseSession::factory()->count(3)->create(['teacher_id' => $teacherB->id]);

        Sanctum::actingAs($teacherA);

        $this->getJson('/api/me/sessions')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_non_teacher_user_gets_empty_list(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        CourseSession::factory()->count(2)->create();

        Sanctum::actingAs($admin);

        $this->getJson('/api/me/sessions')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_filter_from_and_to_dates(): void
    {
        $teacher = $this->teacher();
        CourseSession::factory()->create(['teacher_id' => $teacher->id, 'session_date' => '2026-04-10']);
        CourseSession::factory()->create(['teacher_id' => $teacher->id, 'session_date' => '2026-05-15']);
        CourseSession::factory()->create(['teacher_id' => $teacher->id, 'session_date' => '2026-06-20']);

        Sanctum::actingAs($teacher);

        $this->getJson('/api/me/sessions?from=2026-05-01&to=2026-05-31')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.session_date', '2026-05-15');
    }

    public function test_response_includes_subject_and_class_group_relations(): void
    {
        $teacher = $this->teacher();
        $session = CourseSession::factory()->create(['teacher_id' => $teacher->id]);

        Sanctum::actingAs($teacher);

        $this->getJson('/api/me/sessions')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'session_date', 'start_time', 'end_time', 'subject', 'class_group']],
            ])
            ->assertJsonPath('data.0.id', $session->id)
            ->assertJsonPath('data.0.subject.id', $session->subject_id)
            ->assertJsonPath('data.0.class_group.id', $session->class_group_id);
    }

    public function test_results_ordered_by_date_ascending(): void
    {
        $teacher = $this->teacher();
        CourseSession::factory()->create(['teacher_id' => $teacher->id, 'session_date' => '2026-06-20']);
        CourseSession::factory()->create(['teacher_id' => $teacher->id, 'session_date' => '2026-04-10']);
        CourseSession::factory()->create(['teacher_id' => $teacher->id, 'session_date' => '2026-05-15']);

        Sanctum::actingAs($teacher);

        $this->getJson('/api/me/sessions')
            ->assertOk()
            ->assertJsonPath('data.0.session_date', '2026-04-10')
            ->assertJsonPath('data.1.session_date', '2026-05-15')
            ->assertJsonPath('data.2.session_date', '2026-06-20');
    }
}
