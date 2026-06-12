<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DuplicateWeekTest extends TestCase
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

    private function seedSourceWeek(string $monday, int $count = 3, ?int $classGroupId = null): array
    {
        $teacher = $this->teacher();
        $subject = Subject::factory()->create();
        $group = $classGroupId !== null
            ? ClassGroup::find($classGroupId)
            : ClassGroup::factory()->create();

        $created = [];
        for ($i = 0; $i < $count; $i++) {
            $created[] = CourseSession::factory()->create([
                'subject_id' => $subject->id,
                'teacher_id' => $teacher->id,
                'class_group_id' => $group->id,
                'session_date' => date('Y-m-d', strtotime($monday.' +'.$i.' days')),
                'start_time' => sprintf('%02d:00', 8 + $i),
                'end_time' => sprintf('%02d:30', 9 + $i),
                'room' => 'A'.($i + 1),
            ]);
        }

        return ['group' => $group, 'sessions' => $created];
    }

    // ───────── auth / role ─────────

    public function test_unauthenticated_returns_401(): void
    {
        $this->postJson('/api/course-sessions/duplicate-week', [])->assertUnauthorized();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->postJson('/api/course-sessions/duplicate-week', [])->assertForbidden();
    }

    public function test_agent_returns_403(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/course-sessions/duplicate-week', [])->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $this->postJson('/api/course-sessions/duplicate-week', [])->assertForbidden();
    }

    // ───────── validation ─────────

    public function test_validation_requires_all_fields(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions/duplicate-week', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['source_week_start', 'target_weeks_start', 'target_weeks_end']);
    }

    public function test_validation_rejects_non_monday_source(): void
    {
        Sanctum::actingAs($this->admin());
        // 2026-05-12 is a Tuesday
        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => '2026-05-12',
            'target_weeks_start' => '2026-05-18',
            'target_weeks_end' => '2026-05-25',
        ])->assertUnprocessable()->assertJsonValidationErrors(['source_week_start']);
    }

    public function test_validation_rejects_target_end_before_start(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => '2026-05-04',  // Mon
            'target_weeks_start' => '2026-05-25', // Mon
            'target_weeks_end' => '2026-05-18',   // Mon, before start
        ])->assertUnprocessable()->assertJsonValidationErrors(['target_weeks_end']);
    }

    // ───────── happy path ─────────

    public function test_admin_duplicates_one_week_to_two_target_weeks(): void
    {
        Sanctum::actingAs($this->admin());
        $sourceMonday = '2026-05-04'; // Mon
        $this->seedSourceWeek($sourceMonday, 3);

        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => $sourceMonday,
            'target_weeks_start' => '2026-05-11', // Mon
            'target_weeks_end' => '2026-05-18',   // Mon (2 weeks)
        ])->assertOk()->assertJson([
            'created' => 6,    // 3 sessions × 2 target weeks
            'skipped' => 0,
            'source_count' => 3,
        ]);

        // Check at least one expected session lands on the second target week.
        // (Using Eloquent because assertDatabaseHas string-compares the date as
        //  "Y-m-d 00:00:00" on SQLite and "Y-m-d" on MySQL — Eloquent normalises.)
        $this->assertTrue(
            CourseSession::query()
                ->whereDate('session_date', '2026-05-18')
                ->where('start_time', '08:00')
                ->where('room', 'A1')
                ->exists(),
            'Expected duplicated session on 2026-05-18 at 08:00 in room A1.',
        );
        $this->assertTrue(
            CourseSession::query()
                ->whereDate('session_date', '2026-05-19')
                ->where('start_time', '09:00')
                ->where('room', 'A2')
                ->exists(),
            'Expected duplicated session on 2026-05-19 at 09:00 in room A2.',
        );
    }

    public function test_idempotent_skip_when_target_already_has_session(): void
    {
        Sanctum::actingAs($this->admin());
        $sourceMonday = '2026-05-04';
        $this->seedSourceWeek($sourceMonday, 2);

        // First duplication.
        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => $sourceMonday,
            'target_weeks_start' => '2026-05-11',
            'target_weeks_end' => '2026-05-11',
        ])->assertOk();

        // Second run: nothing new should be created.
        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => $sourceMonday,
            'target_weeks_start' => '2026-05-11',
            'target_weeks_end' => '2026-05-11',
        ])->assertOk()->assertJson([
            'created' => 0,
            'skipped' => 2,
        ]);
    }

    public function test_class_group_filter_only_duplicates_sessions_for_that_group(): void
    {
        Sanctum::actingAs($this->admin());
        $sourceMonday = '2026-05-04';

        // Two different groups in the source week.
        ['group' => $groupA] = $this->seedSourceWeek($sourceMonday, 2);
        $this->seedSourceWeek($sourceMonday, 3); // groupB (independent)

        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => $sourceMonday,
            'target_weeks_start' => '2026-05-11',
            'target_weeks_end' => '2026-05-11',
            'class_group_id' => $groupA->id,
        ])->assertOk()->assertJson([
            'created' => 2,    // only groupA's 2 sessions
            'source_count' => 2,
        ]);
    }

    public function test_duplicating_onto_same_week_is_a_noop(): void
    {
        Sanctum::actingAs($this->admin());
        $sourceMonday = '2026-05-04';
        $this->seedSourceWeek($sourceMonday, 2);

        $this->postJson('/api/course-sessions/duplicate-week', [
            'source_week_start' => $sourceMonday,
            'target_weeks_start' => $sourceMonday,
            'target_weeks_end' => $sourceMonday,
        ])->assertOk()->assertJson([
            'created' => 0,
            'skipped' => 0,
        ]);
    }
}
