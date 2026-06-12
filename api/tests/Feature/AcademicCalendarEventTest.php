<?php

namespace Tests\Feature;

use App\Models\AcademicCalendarEvent;
use App\Models\AcademicYear;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AcademicCalendarEventTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'academic_year_id' => AcademicYear::factory()->create()->id,
            'title' => 'Vacances de Printemps',
            'description' => 'Pause de mi-semestre.',
            'starts_on' => '2026-03-16',
            'ends_on' => '2026-03-29',
            'kind' => 'holiday',
            'color' => '#ec4899',
        ], $overrides);
    }

    public function test_index_requires_auth(): void
    {
        $this->getJson('/api/academic-calendar-events')->assertUnauthorized();
    }

    public function test_authed_users_can_list(): void
    {
        AcademicCalendarEvent::factory()->count(3)->create();
        Sanctum::actingAs($this->studentUser());

        $this->getJson('/api/academic-calendar-events')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_student_cannot_create(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->postJson('/api/academic-calendar-events', $this->payload())->assertForbidden();
    }

    public function test_agent_can_create(): void
    {
        Sanctum::actingAs($this->agent());

        $this->postJson('/api/academic-calendar-events', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.title', 'Vacances de Printemps')
            ->assertJsonPath('data.color', '#ec4899');
    }

    public function test_admin_can_create(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/academic-calendar-events', $this->payload())->assertCreated();
    }

    public function test_validation_rejects_bad_color(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/academic-calendar-events', $this->payload(['color' => 'red']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['color']);
    }

    public function test_validation_rejects_end_before_start(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/academic-calendar-events', $this->payload([
            'starts_on' => '2026-03-30',
            'ends_on' => '2026-03-29',
        ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['ends_on']);
    }

    public function test_validation_rejects_invalid_kind(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/academic-calendar-events', $this->payload(['kind' => 'foo']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['kind']);
    }

    public function test_agent_can_update(): void
    {
        $event = AcademicCalendarEvent::factory()->create();
        Sanctum::actingAs($this->agent());

        $this->patchJson("/api/academic-calendar-events/{$event->id}", ['title' => 'Updated'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Updated');
    }

    public function test_agent_can_destroy(): void
    {
        $event = AcademicCalendarEvent::factory()->create();
        Sanctum::actingAs($this->agent());

        $this->deleteJson("/api/academic-calendar-events/{$event->id}")->assertNoContent();
        $this->assertDatabaseMissing('academic_calendar_events', ['id' => $event->id]);
    }

    public function test_student_cannot_destroy(): void
    {
        $event = AcademicCalendarEvent::factory()->create();
        Sanctum::actingAs($this->studentUser());

        $this->deleteJson("/api/academic-calendar-events/{$event->id}")->assertForbidden();
    }
}
