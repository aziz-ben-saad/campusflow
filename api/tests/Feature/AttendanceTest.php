<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Justification;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AttendanceTest extends TestCase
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
    private function student(): User { return tap(User::factory()->create())->assignRole('student'); }

    /**
     * Builds a session for $teacher with two students enrolled in its class group.
     *
     * @return array{session: CourseSession, students: array<int, Student>}
     */
    private function sessionWithRoster(User $teacher): array
    {
        $group = ClassGroup::factory()->create();
        $session = CourseSession::factory()->create([
            'teacher_id' => $teacher->id,
            'class_group_id' => $group->id,
        ]);
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $group->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $group->id]);

        return ['session' => $session, 'students' => [$studentA, $studentB]];
    }

    public function test_unauthenticated_returns_401(): void
    {
        $session = CourseSession::factory()->create();
        $this->getJson("/api/course-sessions/{$session->id}/attendance")->assertStatus(401);
        $this->postJson("/api/course-sessions/{$session->id}/attendance", ['absences' => []])->assertStatus(401);
    }

    public function test_student_role_is_forbidden(): void
    {
        $session = CourseSession::factory()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/course-sessions/{$session->id}/attendance")->assertStatus(403);
        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [['student_id' => 1, 'status' => 'present']],
        ])->assertStatus(403);
    }

    public function test_teacher_cannot_pointe_a_colleagues_session(): void
    {
        $sessionOwner = $this->teacher();
        $intruder = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($sessionOwner);

        Sanctum::actingAs($intruder);

        $this->getJson("/api/course-sessions/{$session->id}/attendance")->assertStatus(403);
        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [['student_id' => $students[0]->id, 'status' => 'present']],
        ])->assertStatus(403);
    }

    public function test_teacher_can_view_their_own_session_roster(): void
    {
        $teacher = $this->teacher();
        ['session' => $session] = $this->sessionWithRoster($teacher);

        Sanctum::actingAs($teacher);

        $this->getJson("/api/course-sessions/{$session->id}/attendance")
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'session' => ['id', 'class_group_id'],
                    'roster' => [['student' => ['id'], 'absence']],
                ],
            ])
            ->assertJsonCount(2, 'data.roster')
            ->assertJsonPath('data.session.id', $session->id);
    }

    public function test_admin_can_view_any_session_roster(): void
    {
        ['session' => $session] = $this->sessionWithRoster($this->teacher());
        Sanctum::actingAs($this->admin());

        $this->getJson("/api/course-sessions/{$session->id}/attendance")
            ->assertOk()
            ->assertJsonCount(2, 'data.roster');
    }

    public function test_bulk_upsert_creates_absences_with_creator(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);

        Sanctum::actingAs($teacher);

        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [
                ['student_id' => $students[0]->id, 'status' => 'present'],
                ['student_id' => $students[1]->id, 'status' => 'absent'],
            ],
        ])->assertOk()->assertJsonCount(2, 'data');

        $this->assertDatabaseHas('absences', [
            'student_id' => $students[0]->id,
            'course_session_id' => $session->id,
            'status' => 'present',
            'created_by' => $teacher->id,
        ]);
        $this->assertDatabaseHas('absences', [
            'student_id' => $students[1]->id,
            'course_session_id' => $session->id,
            'status' => 'absent',
        ]);
    }

    public function test_bulk_upsert_is_idempotent_and_updates_existing_rows(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);

        Sanctum::actingAs($teacher);

        $payload = ['absences' => [['student_id' => $students[0]->id, 'status' => 'present']]];
        $this->postJson("/api/course-sessions/{$session->id}/attendance", $payload)->assertOk();

        // Re-POST with status flipped — should update the existing row, not create a new one.
        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [['student_id' => $students[0]->id, 'status' => 'late']],
        ])->assertOk();

        $this->assertSame(1, Absence::query()
            ->where('student_id', $students[0]->id)
            ->where('course_session_id', $session->id)
            ->count());
        $this->assertSame('late', Absence::query()
            ->where('student_id', $students[0]->id)
            ->where('course_session_id', $session->id)
            ->value('status'));
    }

    public function test_bulk_validation_rejects_invalid_status(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);

        Sanctum::actingAs($teacher);

        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [['student_id' => $students[0]->id, 'status' => 'whatever']],
        ])->assertStatus(422)->assertJsonValidationErrors(['absences.0.status']);
    }

    public function test_bulk_validation_rejects_student_outside_session_group(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);

        $otherGroup = ClassGroup::factory()->create();
        $outsider = Student::factory()->create();
        Enrollment::factory()->for($outsider)->create(['class_group_id' => $otherGroup->id]);

        Sanctum::actingAs($teacher);

        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [
                ['student_id' => $students[0]->id, 'status' => 'present'],
                ['student_id' => $outsider->id, 'status' => 'absent'],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['absences.1.student_id']);

        $this->assertDatabaseMissing('absences', [
            'student_id' => $outsider->id,
            'course_session_id' => $session->id,
        ]);
        $this->assertDatabaseMissing('absences', [
            'student_id' => $students[0]->id,
            'course_session_id' => $session->id,
        ]);
    }

    public function test_bulk_validation_rejects_missing_absences(): void
    {
        $teacher = $this->teacher();
        ['session' => $session] = $this->sessionWithRoster($teacher);

        Sanctum::actingAs($teacher);

        $this->postJson("/api/course-sessions/{$session->id}/attendance", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['absences']);
    }

    public function test_show_includes_existing_absence_for_a_student(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);
        Absence::factory()->create([
            'student_id' => $students[0]->id,
            'course_session_id' => $session->id,
            'status' => 'absent',
        ]);

        Sanctum::actingAs($teacher);

        $response = $this->getJson("/api/course-sessions/{$session->id}/attendance")->assertOk();
        $roster = $response->json('data.roster');
        $rowWithAbsence = collect($roster)->firstWhere('student.id', $students[0]->id);
        $this->assertNotNull($rowWithAbsence['absence']);
        $this->assertSame('absent', $rowWithAbsence['absence']['status']);
    }

    public function test_show_exposes_justification_for_teacher(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);
        $absence = Absence::factory()->create([
            'student_id' => $students[0]->id,
            'course_session_id' => $session->id,
            'status' => 'absent',
        ]);
        Justification::factory()->create([
            'absence_id' => $absence->id,
            'status' => 'approved',
            'reason' => 'Certificat médical',
        ]);

        Sanctum::actingAs($teacher);

        $response = $this->getJson("/api/course-sessions/{$session->id}/attendance")->assertOk();
        $row = collect($response->json('data.roster'))->firstWhere('student.id', $students[0]->id);
        $this->assertSame('approved', $row['absence']['justification']['status']);
        $this->assertSame('Certificat médical', $row['absence']['justification']['reason']);
    }

    public function test_deleting_session_cascades_to_absences(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);
        Absence::factory()->create([
            'student_id' => $students[0]->id,
            'course_session_id' => $session->id,
        ]);
        $this->assertSame(1, Absence::query()->where('course_session_id', $session->id)->count());

        $session->delete();

        $this->assertSame(0, Absence::query()->where('course_session_id', $session->id)->count());
    }

    public function test_agent_can_pointe_any_session(): void
    {
        $teacher = $this->teacher();
        ['session' => $session, 'students' => $students] = $this->sessionWithRoster($teacher);

        Sanctum::actingAs($this->agent());

        $this->postJson("/api/course-sessions/{$session->id}/attendance", [
            'absences' => [['student_id' => $students[0]->id, 'status' => 'late']],
        ])->assertOk();
    }
}
