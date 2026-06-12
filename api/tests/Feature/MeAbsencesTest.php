<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\CourseSession;
use App\Models\Justification;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MeAbsencesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/absences')->assertStatus(401);
    }

    public function test_admin_without_student_row_returns_404(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);

        $this->getJson('/api/me/absences')->assertStatus(404);
    }

    public function test_student_only_sees_their_own_absences(): void
    {
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Absence::factory()->count(2)->create(['student_id' => $studentA->id]);
        Absence::factory()->count(3)->create(['student_id' => $studentB->id]);

        Sanctum::actingAs($studentA->user);

        $this->getJson('/api/me/absences')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_response_includes_session_and_justification_relations(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id, 'status' => 'absent']);
        Justification::factory()->create([
            'absence_id' => $absence->id,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/absences')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'status', 'course_session', 'justification' => ['id', 'status']]],
            ])
            ->assertJsonPath('data.0.justification.status', 'pending');
    }

    public function test_status_filter_works(): void
    {
        $student = Student::factory()->create();
        Absence::factory()->create(['student_id' => $student->id, 'status' => 'absent']);
        Absence::factory()->create(['student_id' => $student->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $student->id, 'status' => 'late']);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/absences?status=absent')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'absent');
    }
}
