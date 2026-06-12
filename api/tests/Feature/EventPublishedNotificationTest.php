<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\User;
use App\Notifications\EventPublishedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EventPublishedNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    private function payload(?string $publishedAt = null): array
    {
        return [
            'title' => 'JPO 2026',
            'description' => 'Journée portes ouvertes du campus.',
            'location' => 'Campus principal',
            'starts_at' => now()->addMonth()->toIso8601String(),
            'ends_at' => now()->addMonth()->addHours(8)->toIso8601String(),
            'capacity' => 200,
            'published_at' => $publishedAt,
        ];
    }

    public function test_creating_a_published_event_notifies_everyone_except_creator(): void
    {
        $creator = $this->agent();
        $student = $this->studentUser();
        $teacher = $this->teacher();
        Sanctum::actingAs($creator);

        $this->postJson('/api/events', $this->payload(now()->subMinute()->toIso8601String()))
            ->assertCreated();

        Notification::assertNotSentTo($creator, EventPublishedNotification::class);
        Notification::assertSentTo($student, EventPublishedNotification::class);
        Notification::assertSentTo($teacher, EventPublishedNotification::class);
    }

    public function test_creating_a_draft_event_does_not_notify(): void
    {
        $creator = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($creator);

        $this->postJson('/api/events', $this->payload(null))->assertCreated();

        Notification::assertNotSentTo($student, EventPublishedNotification::class);
    }

    public function test_publishing_a_draft_event_via_update_notifies(): void
    {
        $creator = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($creator);

        $event = Event::factory()->create([
            'created_by' => $creator->id,
            'published_at' => null,
        ]);

        $this->patchJson("/api/events/{$event->id}", [
            'published_at' => now()->subMinute()->toIso8601String(),
        ])->assertOk();

        Notification::assertSentTo($student, EventPublishedNotification::class);
        Notification::assertNotSentTo($creator, EventPublishedNotification::class);
    }

    public function test_re_saving_already_published_event_does_not_notify_again(): void
    {
        $creator = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($creator);

        $event = Event::factory()->create([
            'created_by' => $creator->id,
            'published_at' => now()->subDay(),
        ]);

        $this->patchJson("/api/events/{$event->id}", ['title' => 'JPO 2026 — édition revue'])
            ->assertOk();

        Notification::assertNotSentTo($student, EventPublishedNotification::class);
    }

    public function test_scheduled_in_future_does_not_notify_yet(): void
    {
        $creator = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($creator);

        $this->postJson('/api/events', $this->payload(now()->addDays(3)->toIso8601String()))
            ->assertCreated();

        Notification::assertNotSentTo($student, EventPublishedNotification::class);
    }
}
