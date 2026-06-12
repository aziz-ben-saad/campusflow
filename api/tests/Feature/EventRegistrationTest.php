<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EventRegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_unauthenticated_register_returns_401(): void
    {
        $event = Event::factory()->create();
        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(401);
    }

    public function test_admin_without_student_cannot_register(): void
    {
        $event = Event::factory()->create();
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);

        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(403);
    }

    public function test_student_can_register_to_published_event(): void
    {
        $event = Event::factory()->create(['capacity' => 5]);
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")
            ->assertStatus(201)
            ->assertJsonPath('data.event_id', $event->id)
            ->assertJsonPath('data.student_id', $student->id)
            ->assertJsonPath('data.status', 'active');

        $this->assertDatabaseHas('event_registrations', [
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'active',
        ]);
    }

    public function test_cannot_register_to_draft_event(): void
    {
        $event = Event::factory()->draft()->create();
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['event']);
    }

    public function test_cannot_register_to_cancelled_event(): void
    {
        $event = Event::factory()->cancelled()->create();
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['event']);
    }

    public function test_cannot_register_to_past_event(): void
    {
        $event = Event::factory()->create(['starts_at' => now()->subDay()]);
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['event']);
    }

    public function test_cannot_register_twice_in_a_row(): void
    {
        $event = Event::factory()->create(['capacity' => 5]);
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(201);
        $this->postJson("/api/me/events/{$event->id}/register")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['registration']);
    }

    public function test_capacity_full_returns_409(): void
    {
        $event = Event::factory()->create(['capacity' => 2]);
        EventRegistration::factory()->count(2)->create(['event_id' => $event->id, 'status' => 'active']);

        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(409);
    }

    public function test_cancelled_registrations_dont_count_against_capacity(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        // 1 cancelled registration in the past — should NOT count.
        EventRegistration::factory()->cancelled()->create(['event_id' => $event->id]);

        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(201);
    }

    public function test_student_can_unregister_then_re_register(): void
    {
        $event = Event::factory()->create(['capacity' => 5]);
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(201);
        $this->deleteJson("/api/me/events/{$event->id}/register")->assertNoContent();

        // Cancelled row should be preserved + a new active row is allowed.
        $this->assertDatabaseHas('event_registrations', [
            'event_id' => $event->id, 'student_id' => $student->id, 'status' => 'cancelled',
        ]);

        $this->postJson("/api/me/events/{$event->id}/register")->assertStatus(201);

        $active = EventRegistration::where('event_id', $event->id)
            ->where('student_id', $student->id)
            ->where('status', 'active')
            ->count();
        $this->assertSame(1, $active);

        $cancelled = EventRegistration::where('event_id', $event->id)
            ->where('student_id', $student->id)
            ->where('status', 'cancelled')
            ->count();
        $this->assertSame(1, $cancelled);
    }

    public function test_unregister_404_when_no_active_registration(): void
    {
        $event = Event::factory()->create();
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->deleteJson("/api/me/events/{$event->id}/register")->assertStatus(404);
    }

    public function test_index_returns_only_my_registrations(): void
    {
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        EventRegistration::factory()->count(2)->create(['student_id' => $studentA->id]);
        EventRegistration::factory()->count(3)->create(['student_id' => $studentB->id]);

        Sanctum::actingAs($studentA->user);

        $this->getJson('/api/me/event-registrations')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_status_filter(): void
    {
        $student = Student::factory()->create();
        EventRegistration::factory()->create(['student_id' => $student->id, 'status' => 'active']);
        EventRegistration::factory()->cancelled()->create(['student_id' => $student->id]);

        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/event-registrations?status=active')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'active');
    }

    public function test_my_registration_status_appears_in_event_resource(): void
    {
        $event = Event::factory()->create();
        $student = Student::factory()->create();
        EventRegistration::factory()->create([
            'event_id' => $event->id, 'student_id' => $student->id, 'status' => 'active',
        ]);

        Sanctum::actingAs($student->user);

        $this->getJson("/api/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.my_registration_status', 'active')
            ->assertJsonPath('data.registered_count', 1);
    }
}
