<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Models\User;
use App\Notifications\EventCancelledNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EventTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function student(): User { return Student::factory()->create()->user; }

    public function test_unauthenticated_index_returns_401(): void
    {
        $this->getJson('/api/events')->assertStatus(401);
    }

    public function test_student_only_sees_published_non_cancelled_events(): void
    {
        Event::factory()->count(2)->create(); // published
        Event::factory()->draft()->create();
        Event::factory()->cancelled()->create();

        Sanctum::actingAs($this->student());
        $this->getJson('/api/events')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_staff_sees_all_events(): void
    {
        Event::factory()->create();
        Event::factory()->draft()->create();
        Event::factory()->cancelled()->create();

        Sanctum::actingAs($this->agent());
        $this->getJson('/api/events')->assertOk()->assertJsonCount(3, 'data');
    }

    public function test_staff_filter_drafts(): void
    {
        Event::factory()->create();
        $draft = Event::factory()->draft()->create();

        Sanctum::actingAs($this->admin());
        $this->getJson('/api/events?filter=drafts')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $draft->id);
    }

    public function test_student_show_draft_returns_404(): void
    {
        $draft = Event::factory()->draft()->create();
        Sanctum::actingAs($this->student());
        $this->getJson("/api/events/{$draft->id}")->assertStatus(404);
    }

    public function test_student_cannot_create_event(): void
    {
        Sanctum::actingAs($this->student());
        $this->postJson('/api/events', [
            'title' => 'X', 'description' => 'X', 'starts_at' => now()->toIso8601String(), 'capacity' => 10,
        ])->assertStatus(403);
    }

    public function test_admin_can_create_event_and_creator_is_set(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $start = now()->addDays(5)->toIso8601String();
        $end = now()->addDays(5)->addHours(2)->toIso8601String();
        $this->postJson('/api/events', [
            'title' => 'JPO 2026',
            'description' => 'Journée portes ouvertes.',
            'location' => 'Amphi A',
            'starts_at' => $start,
            'ends_at' => $end,
            'capacity' => 50,
            'published_at' => now()->toIso8601String(),
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.title', 'JPO 2026')
            ->assertJsonPath('data.capacity', 50)
            ->assertJsonPath('data.created_by', $admin->id)
            ->assertJsonPath('data.is_published', true);
    }

    public function test_validation_requires_required_fields(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/events', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title', 'description', 'starts_at', 'capacity']);
    }

    public function test_validation_capacity_min_1(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/events', [
            'title' => 'X', 'description' => 'X', 'starts_at' => now()->toIso8601String(), 'capacity' => 0,
        ])->assertStatus(422)->assertJsonValidationErrors(['capacity']);
    }

    public function test_validation_ends_at_after_or_equal_starts_at(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/events', [
            'title' => 'X',
            'description' => 'X',
            'starts_at' => '2026-06-01 10:00:00',
            'ends_at' => '2026-05-31 10:00:00',
            'capacity' => 10,
        ])->assertStatus(422)->assertJsonValidationErrors(['ends_at']);
    }

    public function test_admin_can_update_event(): void
    {
        $event = Event::factory()->create(['title' => 'Old']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/events/{$event->id}", ['title' => 'New'])
            ->assertOk()
            ->assertJsonPath('data.title', 'New');
    }

    public function test_admin_can_delete_event(): void
    {
        $event = Event::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/events/{$event->id}")->assertNoContent();
        // Soft delete since 2026-05-07 — restorable via /events/{id}/restore.
        $this->assertSoftDeleted('events', ['id' => $event->id]);
    }

    public function test_soft_deleting_event_keeps_existing_registrations(): void
    {
        // Behavior change since 2026-05-07: events are soft-deleted now, so the
        // ON DELETE CASCADE on event_registrations no longer fires. Registrations
        // remain attached and are restored along with the event.
        $event = Event::factory()->create();
        EventRegistration::factory()->create(['event_id' => $event->id]);
        EventRegistration::factory()->create(['event_id' => $event->id]);

        $event->delete();
        $this->assertSame(2, EventRegistration::where('event_id', $event->id)->count());
    }

    public function test_admin_can_cancel_event_and_active_registrants_are_notified(): void
    {
        Notification::fake();

        $event = Event::factory()->create();
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        $studentC = Student::factory()->create();
        EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $studentA->id, 'status' => 'active']);
        EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $studentB->id, 'status' => 'active']);
        EventRegistration::factory()->cancelled()->create(['event_id' => $event->id, 'student_id' => $studentC->id]);

        Sanctum::actingAs($this->admin());

        $this->postJson("/api/events/{$event->id}/cancel", ['reason' => 'COVID outbreak'])
            ->assertOk()
            ->assertJsonPath('data.is_cancelled', true);

        $this->assertNotNull($event->fresh()->cancelled_at);

        // Only the 2 active registrants are notified, not the previously-cancelled one.
        Notification::assertSentTo([$studentA->user, $studentB->user], EventCancelledNotification::class);
        Notification::assertNotSentTo([$studentC->user], EventCancelledNotification::class);
    }

    public function test_cannot_cancel_already_cancelled_event(): void
    {
        $event = Event::factory()->cancelled()->create();
        Sanctum::actingAs($this->admin());

        $this->postJson("/api/events/{$event->id}/cancel", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['event']);
    }

    public function test_index_includes_registered_count(): void
    {
        $event = Event::factory()->create(['capacity' => 10]);
        EventRegistration::factory()->count(3)->create(['event_id' => $event->id, 'status' => 'active']);
        EventRegistration::factory()->cancelled()->create(['event_id' => $event->id]);

        Sanctum::actingAs($this->admin());

        $response = $this->getJson('/api/events')->assertOk();
        $row = collect($response->json('data'))->firstWhere('id', $event->id);
        $this->assertSame(3, $row['registered_count'], 'cancelled rows should not count');
        $this->assertSame(false, $row['is_full']);
    }

    public function test_no_n_plus_one_on_index(): void
    {
        Event::factory()->count(10)->create();
        Sanctum::actingAs($this->admin());

        \DB::flushQueryLog();
        \DB::enableQueryLog();
        $this->getJson('/api/events?per_page=10')->assertOk();
        $count = count(\DB::getQueryLog());
        \DB::disableQueryLog();

        $this->assertLessThan(10, $count, "Index ran {$count} queries — likely N+1.");
    }
}
