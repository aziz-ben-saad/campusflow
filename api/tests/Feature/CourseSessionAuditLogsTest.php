<?php

namespace Tests\Feature;

use App\Models\CourseSession;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseSessionAuditLogsTest extends TestCase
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
        $session = CourseSession::factory()->create();
        $this->getJson("/api/course-sessions/{$session->id}/audit-logs")->assertUnauthorized();
    }

    public function test_agent_returns_403(): void
    {
        Sanctum::actingAs($this->agent());
        $session = CourseSession::factory()->create();
        $this->getJson("/api/course-sessions/{$session->id}/audit-logs")->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $session = CourseSession::factory()->create();
        $this->getJson("/api/course-sessions/{$session->id}/audit-logs")->assertForbidden();
    }

    public function test_admin_sees_creation_and_update_events_recorded_by_auditable_trait(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $session = CourseSession::factory()->create(['room' => 'A1']);
        $session->update(['room' => 'B22']);

        $response = $this->getJson("/api/course-sessions/{$session->id}/audit-logs")->assertOk();
        $events = collect($response->json('data'))->pluck('event')->all();

        // Newest first — both 'created' and 'updated' present, in some order.
        $this->assertContains('created', $events);
        $this->assertContains('updated', $events);
        $this->assertSame(2, count($events));
    }

    public function test_audit_log_includes_old_and_new_values_on_updates(): void
    {
        Sanctum::actingAs($this->admin());

        $session = CourseSession::factory()->create(['room' => 'A1']);
        $session->update(['room' => 'B22']);

        $logs = $this->getJson("/api/course-sessions/{$session->id}/audit-logs")
            ->assertOk()
            ->json('data');

        $update = collect($logs)->firstWhere('event', 'updated');
        $this->assertNotNull($update);
        $this->assertSame('A1', $update['old_values']['room'] ?? null);
        $this->assertSame('B22', $update['new_values']['room'] ?? null);
    }
}
