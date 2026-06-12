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

class AbsenceStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Cache::flush();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function student(): User { return Student::factory()->create()->user; }

    /**
     * Build a stable scenario for these tests:
     * - 2 students in 1 group, 1 subject, 1 session (date 2026-04-15).
     * - student A: present + absent + late on 3 different sessions.
     * - student B: 2× absent + 1× present on 3 different sessions.
     * Total: 9 marks (4 absent / 3 present / 2 late) → absence_rate = 4/9.
     *
     * @return array{group:ClassGroup,subject:Subject,sessions:array<CourseSession>,studentA:Student,studentB:Student}
     */
    private function fixture(): array
    {
        $group = ClassGroup::factory()->create();
        $subject = Subject::factory()->create();
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();

        $sessions = collect(['2026-04-10', '2026-04-15', '2026-04-20'])
            ->map(fn ($d) => CourseSession::factory()->create([
                'class_group_id' => $group->id,
                'subject_id' => $subject->id,
                'session_date' => $d,
            ]))
            ->all();

        Absence::factory()->create(['student_id' => $studentA->id, 'course_session_id' => $sessions[0]->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $studentA->id, 'course_session_id' => $sessions[1]->id, 'status' => 'absent']);
        Absence::factory()->create(['student_id' => $studentA->id, 'course_session_id' => $sessions[2]->id, 'status' => 'late']);

        Absence::factory()->create(['student_id' => $studentB->id, 'course_session_id' => $sessions[0]->id, 'status' => 'absent']);
        Absence::factory()->create(['student_id' => $studentB->id, 'course_session_id' => $sessions[1]->id, 'status' => 'absent']);
        Absence::factory()->create(['student_id' => $studentB->id, 'course_session_id' => $sessions[2]->id, 'status' => 'present']);

        // Late counted as present for the attendance rate calculation.
        return compact('group', 'subject', 'sessions', 'studentA', 'studentB');
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/stats/absences')->assertStatus(401);
    }

    public function test_student_cannot_access_stats(): void
    {
        Sanctum::actingAs($this->student());
        $this->getJson('/api/stats/absences')->assertStatus(403);
    }

    public function test_admin_gets_global_totals(): void
    {
        $this->fixture();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/stats/absences')
            ->assertOk()
            ->assertJsonPath('data.totals.present', 2)
            ->assertJsonPath('data.totals.absent', 3)
            ->assertJsonPath('data.totals.late', 1)
            ->assertJsonPath('data.totals.total_marks', 6)
            ->assertJsonPath('data.totals.absence_rate', 0.5)
            ->assertJsonPath('data.totals.attendance_rate', 0.5)
            ->assertJsonPath('data.breakdown', null);
    }

    public function test_agent_can_access_stats(): void
    {
        $this->fixture();
        Sanctum::actingAs($this->agent());

        $this->getJson('/api/stats/absences')->assertOk();
    }

    public function test_filter_by_student(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($this->admin());

        // Student A: 1 present, 1 absent, 1 late → 3 marks, 1/3 absence_rate.
        $this->getJson("/api/stats/absences?student_id={$f['studentA']->id}")
            ->assertOk()
            ->assertJsonPath('data.totals.present', 1)
            ->assertJsonPath('data.totals.absent', 1)
            ->assertJsonPath('data.totals.late', 1)
            ->assertJsonPath('data.totals.total_marks', 3);
    }

    public function test_filter_by_date_range(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($this->admin());

        // Window 2026-04-15..2026-04-15 → only the middle session, 2 marks (1 absent + 1 absent).
        $this->getJson('/api/stats/absences?from=2026-04-15&to=2026-04-15')
            ->assertOk()
            ->assertJsonPath('data.totals.absent', 2)
            ->assertJsonPath('data.totals.present', 0)
            ->assertJsonPath('data.totals.late', 0);
    }

    public function test_breakdown_by_student(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($this->admin());

        $response = $this->getJson('/api/stats/absences?breakdown=student')
            ->assertOk()
            ->assertJsonCount(2, 'data.breakdown');

        $items = collect($response->json('data.breakdown'));
        // Student B is worst (2 absences out of 3 = 2/3 absence_rate)
        $this->assertEqualsWithDelta(2/3, $items->first()['absence_rate'], 0.001);
        $this->assertSame($f['studentB']->id, $items->first()['key']);
        // Student A second (1/3)
        $this->assertEqualsWithDelta(1/3, $items->last()['absence_rate'], 0.001);
    }

    public function test_breakdown_by_group(): void
    {
        $f = $this->fixture();

        // Add a second group with different stats so we test ranking.
        $group2 = ClassGroup::factory()->create();
        $session2 = CourseSession::factory()->create([
            'class_group_id' => $group2->id,
            'session_date' => '2026-04-15',
        ]);
        Absence::factory()->create(['student_id' => $f['studentA']->id, 'course_session_id' => $session2->id, 'status' => 'present']);
        Absence::factory()->create(['student_id' => $f['studentB']->id, 'course_session_id' => $session2->id, 'status' => 'present']);

        Sanctum::actingAs($this->admin());

        $response = $this->getJson('/api/stats/absences?breakdown=group')
            ->assertOk()
            ->assertJsonCount(2, 'data.breakdown');

        $items = collect($response->json('data.breakdown'));
        // First group has 50% absence rate, second has 0% — first comes first.
        $this->assertSame($f['group']->id, $items->first()['key']);
        $this->assertEquals(0.5, $items->first()['absence_rate']);
        $this->assertSame($group2->id, $items->last()['key']);
        $this->assertEquals(0, $items->last()['absence_rate']);
    }

    public function test_invalid_breakdown_value_returns_422(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/stats/absences?breakdown=foo')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['breakdown']);
    }

    public function test_response_is_cached_for_subsequent_calls(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($this->admin());

        // First call: query DB, cache result.
        $first = $this->getJson('/api/stats/absences')->assertOk()->json('data');
        $computedAt = $first['computed_at'];

        // Add a new absence — would change totals if recomputed.
        // Use a fresh student to avoid the (student_id, course_session_id) unique constraint.
        $newStudent = Student::factory()->create();
        Absence::factory()->create([
            'student_id' => $newStudent->id,
            'course_session_id' => $f['sessions'][0]->id,
            'status' => 'absent',
        ]);

        // Second call: should hit cache, return same totals + same computed_at.
        $second = $this->getJson('/api/stats/absences')->assertOk()->json('data');

        $this->assertSame($first['totals']['absent'], $second['totals']['absent']);
        $this->assertSame($computedAt, $second['computed_at'], 'Cached payload should be identical (same computed_at)');
    }

    public function test_different_filters_get_different_cache_entries(): void
    {
        $f = $this->fixture();
        Sanctum::actingAs($this->admin());

        $globalTotals = $this->getJson('/api/stats/absences')->assertOk()->json('data.totals');
        $studentTotals = $this->getJson("/api/stats/absences?student_id={$f['studentA']->id}")
            ->assertOk()->json('data.totals');

        $this->assertNotSame($globalTotals['total_marks'], $studentTotals['total_marks']);
    }
}
