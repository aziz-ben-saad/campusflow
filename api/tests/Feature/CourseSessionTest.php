<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseSessionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User
    {
        return tap(User::factory()->create())->assignRole('admin');
    }

    private function agent(): User
    {
        return tap(User::factory()->create())->assignRole('agent');
    }

    private function student(): User
    {
        return tap(User::factory()->create())->assignRole('student');
    }

    private function teacher(): User
    {
        return tap(User::factory()->create())->assignRole('teacher');
    }

    private function payload(array $overrides = []): array
    {
        $subject = Subject::factory()->create();
        $teacher = $this->teacher();
        $group = ClassGroup::factory()->create();

        return array_merge([
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'class_group_id' => $group->id,
            'session_date' => '2026-05-15',
            'start_time' => '08:30',
            'end_time' => '10:00',
            'room' => 'Salle A12',
        ], $overrides);
    }

    // ─── 401 unauthenticated ────────────────────────────────────────────────

    public function test_index_requires_auth(): void
    {
        $this->getJson('/api/course-sessions')->assertUnauthorized();
    }

    public function test_show_requires_auth(): void
    {
        $session = CourseSession::factory()->create();
        $this->getJson("/api/course-sessions/{$session->id}")->assertUnauthorized();
    }

    public function test_store_requires_auth(): void
    {
        $this->postJson('/api/course-sessions', [])->assertUnauthorized();
    }

    public function test_update_requires_auth(): void
    {
        $session = CourseSession::factory()->create();
        $this->patchJson("/api/course-sessions/{$session->id}", [])->assertUnauthorized();
    }

    public function test_destroy_requires_auth(): void
    {
        $session = CourseSession::factory()->create();
        $this->deleteJson("/api/course-sessions/{$session->id}")->assertUnauthorized();
    }

    // ─── 403 student mutations ───────────────────────────────────────────────

    public function test_store_forbidden_for_student(): void
    {
        Sanctum::actingAs($this->student());
        $this->postJson('/api/course-sessions', $this->payload())->assertForbidden();
    }

    public function test_update_forbidden_for_student(): void
    {
        Sanctum::actingAs($this->student());
        $session = CourseSession::factory()->create();
        $this->patchJson("/api/course-sessions/{$session->id}", ['room' => 'X'])->assertForbidden();
    }

    public function test_destroy_forbidden_for_student(): void
    {
        Sanctum::actingAs($this->student());
        $session = CourseSession::factory()->create();
        $this->deleteJson("/api/course-sessions/{$session->id}")->assertForbidden();
    }

    // ─── 422 validation ──────────────────────────────────────────────────────

    public function test_store_requires_all_required_fields(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', [])->assertUnprocessable()
            ->assertJsonValidationErrors([
                'subject_id', 'teacher_id', 'class_group_id',
                'session_date', 'start_time', 'end_time',
            ]);
    }

    public function test_store_rejects_end_before_start(): void
    {
        Sanctum::actingAs($this->admin());
        $payload = $this->payload(['start_time' => '10:00', 'end_time' => '09:00']);
        $this->postJson('/api/course-sessions', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['end_time']);
    }

    public function test_store_rejects_end_equal_to_start(): void
    {
        Sanctum::actingAs($this->admin());
        $payload = $this->payload(['start_time' => '09:00', 'end_time' => '09:00']);
        $this->postJson('/api/course-sessions', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['end_time']);
    }

    public function test_store_rejects_user_without_teacher_role(): void
    {
        Sanctum::actingAs($this->admin());
        $nonTeacher = $this->student(); // exists in users, but not a teacher
        $payload = $this->payload(['teacher_id' => $nonTeacher->id]);
        $this->postJson('/api/course-sessions', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_id']);
    }

    public function test_store_rejects_nonexistent_subject(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', $this->payload(['subject_id' => 9999]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['subject_id']);
    }

    public function test_store_rejects_bad_time_format(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', $this->payload(['start_time' => '8h30']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['start_time']);
    }

    // ─── 200/201/204 happy paths ────────────────────────────────────────────

    public function test_admin_can_create_course_session(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', $this->payload(['room' => 'Salle X1']))
            ->assertCreated()
            ->assertJsonPath('data.room', 'Salle X1')
            ->assertJsonStructure(['data' => ['id', 'subject', 'teacher', 'class_group']]);
    }

    public function test_agent_cannot_create_course_session(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/course-sessions', $this->payload())->assertForbidden();
    }

    public function test_agent_cannot_update_course_session(): void
    {
        Sanctum::actingAs($this->agent());
        $session = CourseSession::factory()->create();
        $this->patchJson("/api/course-sessions/{$session->id}", ['room' => 'X'])->assertForbidden();
    }

    public function test_agent_cannot_destroy_course_session(): void
    {
        Sanctum::actingAs($this->agent());
        $session = CourseSession::factory()->create();
        $this->deleteJson("/api/course-sessions/{$session->id}")->assertForbidden();
    }

    public function test_show_returns_course_session_with_relations(): void
    {
        Sanctum::actingAs($this->student());
        $session = CourseSession::factory()->create();
        $this->getJson("/api/course-sessions/{$session->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $session->id)
            ->assertJsonStructure(['data' => ['id', 'subject', 'teacher', 'class_group']]);
    }

    public function test_admin_can_update_course_session(): void
    {
        Sanctum::actingAs($this->admin());
        $session = CourseSession::factory()->create();
        $this->patchJson("/api/course-sessions/{$session->id}", ['room' => 'Salle Z9'])
            ->assertOk()
            ->assertJsonPath('data.room', 'Salle Z9');
    }

    public function test_admin_can_update_only_end_time(): void
    {
        Sanctum::actingAs($this->admin());
        $session = CourseSession::factory()->create([
            'start_time' => '08:30',
            'end_time' => '10:00',
        ]);
        $this->patchJson("/api/course-sessions/{$session->id}", ['end_time' => '11:00'])
            ->assertOk()
            ->assertJsonPath('data.end_time', '11:00');
    }

    public function test_admin_can_destroy_course_session(): void
    {
        Sanctum::actingAs($this->admin());
        $session = CourseSession::factory()->create();
        $this->deleteJson("/api/course-sessions/{$session->id}")->assertNoContent();
        $this->assertDatabaseMissing('course_sessions', ['id' => $session->id]);
    }

    // ─── Index filters & pagination ──────────────────────────────────────────

    public function test_index_filters_by_teacher_id(): void
    {
        Sanctum::actingAs($this->student());
        $teacherA = $this->teacher();
        $teacherB = $this->teacher();
        CourseSession::factory()->count(2)->create(['teacher_id' => $teacherA->id]);
        CourseSession::factory()->count(3)->create(['teacher_id' => $teacherB->id]);

        $this->getJson("/api/course-sessions?teacher_id={$teacherA->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_filters_by_date_range(): void
    {
        Sanctum::actingAs($this->student());
        CourseSession::factory()->create(['session_date' => '2026-05-01']);
        CourseSession::factory()->create(['session_date' => '2026-05-15']);
        CourseSession::factory()->create(['session_date' => '2026-06-01']);

        $this->getJson('/api/course-sessions?from=2026-05-10&to=2026-05-31')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_index_filters_by_class_group_id(): void
    {
        Sanctum::actingAs($this->student());
        $group = ClassGroup::factory()->create();
        CourseSession::factory()->count(2)->create(['class_group_id' => $group->id]);
        CourseSession::factory()->count(4)->create();

        $this->getJson("/api/course-sessions?class_group_id={$group->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_per_page_clamped_to_100(): void
    {
        Sanctum::actingAs($this->student());
        CourseSession::factory()->count(3)->create();
        $response = $this->getJson('/api/course-sessions?per_page=500')->assertOk();
        $this->assertLessThanOrEqual(100, $response->json('meta.per_page'));
    }

    public function test_no_n_plus_one_on_index(): void
    {
        Sanctum::actingAs($this->student());
        CourseSession::factory()->count(10)->create();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/course-sessions?per_page=10')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(12, $count, "Index ran {$count} queries — likely N+1.");
    }

    // ─── Teacher mutations are forbidden (admin-only since 2026-05-07) ───────

    public function test_teacher_cannot_create_a_session(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();

        $payload = [
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'class_group_id' => $group->id,
            'session_date' => now()->addDays(3)->toDateString(),
            'start_time' => '14:00',
            'end_time' => '15:30',
            'room' => 'B22',
        ];

        $this->postJson('/api/course-sessions', $payload)->assertForbidden();
        $this->assertDatabaseMissing('course_sessions', ['room' => 'B22']);
    }

    public function test_teacher_cannot_update_or_delete_sessions(): void
    {
        Sanctum::actingAs($this->teacher());
        $session = CourseSession::factory()->create();

        $this->patchJson("/api/course-sessions/{$session->id}", ['room' => 'X'])
            ->assertForbidden();
        $this->deleteJson("/api/course-sessions/{$session->id}")->assertForbidden();
    }

    public function test_admin_can_create_a_past_dated_session(): void
    {
        Sanctum::actingAs($this->admin());
        $teacher = $this->teacher();
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();

        $payload = [
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'class_group_id' => $group->id,
            'session_date' => now()->subDays(7)->toDateString(),
            'start_time' => '08:00',
            'end_time' => '09:00',
        ];

        $this->postJson('/api/course-sessions', $payload)->assertCreated();
    }

    // ─── Kind (cours / TD / TP / examen) ─────────────────────────────────────

    public function test_kind_defaults_to_course_when_omitted(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.kind', 'course');
    }

    public function test_admin_can_create_session_with_kind_exam(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', $this->payload(['kind' => 'exam']))
            ->assertCreated()
            ->assertJsonPath('data.kind', 'exam');
    }

    public function test_store_rejects_unknown_kind(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/course-sessions', $this->payload(['kind' => 'lecture']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['kind']);
    }

    public function test_admin_can_update_kind_to_exam(): void
    {
        Sanctum::actingAs($this->admin());
        $session = CourseSession::factory()->create(['kind' => 'course']);
        $this->patchJson("/api/course-sessions/{$session->id}", ['kind' => 'exam'])
            ->assertOk()
            ->assertJsonPath('data.kind', 'exam');
    }
}
