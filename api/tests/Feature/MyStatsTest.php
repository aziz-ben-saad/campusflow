<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Cache::flush();
    }

    /**
     * Stable scenario:
     * - 2 subjects (Algo, POO), 1 group, 4 sessions across 2 months for the student.
     * - Algo: 2 sessions → 1 present + 1 absent (50% attendance)
     * - POO: 2 sessions → 2 present (100% attendance)
     */
    private function fixture(): array
    {
        $student = Student::factory()->create();
        $group = ClassGroup::factory()->create();
        $algo = Subject::factory()->create(['name' => 'Algorithmique']);
        $poo = Subject::factory()->create(['name' => 'POO']);

        $sessions = [
            CourseSession::factory()->create(['class_group_id' => $group->id, 'subject_id' => $algo->id, 'session_date' => '2026-04-10']),
            CourseSession::factory()->create(['class_group_id' => $group->id, 'subject_id' => $algo->id, 'session_date' => '2026-05-10']),
            CourseSession::factory()->create(['class_group_id' => $group->id, 'subject_id' => $poo->id, 'session_date' => '2026-04-15']),
            CourseSession::factory()->create(['class_group_id' => $group->id, 'subject_id' => $poo->id, 'session_date' => '2026-05-15']),
        ];

        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[0]->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[1]->id, 'status' => 'absent']);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[2]->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $student->id, 'course_session_id' => $sessions[3]->id, 'status' => 'present']);

        return compact('student', 'algo', 'poo', 'sessions');
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/stats/absences')->assertStatus(401);
    }

    public function test_admin_without_student_row_returns_404(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);
        $this->getJson('/api/me/stats/absences')->assertStatus(404);
    }

    public function test_global_totals_for_my_absences_only(): void
    {
        $f = $this->fixture();

        // Pollute with another student's data — should NOT leak.
        $other = Student::factory()->create();
        Absence::factory()->create(['student_id' => $other->id, 'course_session_id' => $f['sessions'][0]->id, 'status' => 'absent']);

        Sanctum::actingAs($f['student']->user);

        $this->getJson('/api/me/stats/absences')
            ->assertOk()
            ->assertJsonPath('data.totals.present', 3)
            ->assertJsonPath('data.totals.absent', 1)
            ->assertJsonPath('data.totals.late', 0)
            ->assertJsonPath('data.totals.total_marks', 4)
            ->assertJsonPath('data.totals.absence_rate', 0.25)
            ->assertJsonPath('data.totals.attendance_rate', 0.75);
    }

    public function test_breakdown_by_subject(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($f['student']->user);

        $resp = $this->getJson('/api/me/stats/absences?breakdown=subject')
            ->assertOk()
            ->assertJsonCount(2, 'data.breakdown');

        $items = collect($resp->json('data.breakdown'));
        // Algo (50% absence) ranked higher than POO (0%).
        $this->assertSame('Algorithmique', $items->first()['label']);
        $this->assertEqualsWithDelta(0.5, $items->first()['absence_rate'], 0.001);
        $this->assertSame('POO', $items->last()['label']);
        $this->assertEquals(0, $items->last()['absence_rate']);
    }

    public function test_breakdown_by_month_chronological(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($f['student']->user);

        $resp = $this->getJson('/api/me/stats/absences?breakdown=month')
            ->assertOk()
            ->assertJsonCount(2, 'data.breakdown');

        $items = $resp->json('data.breakdown');
        // Chronological order: April first.
        $this->assertSame('2026-04', $items[0]['key']);
        $this->assertSame('2026-05', $items[1]['key']);
    }

    public function test_filter_by_date_range(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($f['student']->user);

        // April only → 2 marks (1 present Algo + 1 present POO).
        $this->getJson('/api/me/stats/absences?from=2026-04-01&to=2026-04-30')
            ->assertOk()
            ->assertJsonPath('data.totals.total_marks', 2)
            ->assertJsonPath('data.totals.present', 2);
    }

    public function test_attendance_rate_null_when_no_marks(): void
    {
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/stats/absences')
            ->assertOk()
            ->assertJsonPath('data.totals.attendance_rate', null)
            ->assertJsonPath('data.totals.total_marks', 0);
    }

    public function test_invalid_breakdown_returns_422(): void
    {
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/stats/absences?breakdown=group')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['breakdown']);
    }

    public function test_response_is_cached(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($f['student']->user);

        $first = $this->getJson('/api/me/stats/absences')->assertOk()->json('data');

        // Add a new absence — wouldn't affect cached response.
        $newSession = CourseSession::factory()->create(['session_date' => '2026-04-20']);
        Absence::factory()->create(['student_id' => $f['student']->id, 'course_session_id' => $newSession->id, 'status' => 'absent']);

        $second = $this->getJson('/api/me/stats/absences')->assertOk()->json('data');
        $this->assertSame($first['totals']['absent'], $second['totals']['absent']);
        $this->assertSame($first['computed_at'], $second['computed_at']);
    }
}
