<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\User;
use App\Notifications\EventCancelledNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyNotificationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function authedUser(): User
    {
        return tap(User::factory()->create())->assignRole('student');
    }

    private function notify(User $user, int $count = 1): void
    {
        $event = Event::factory()->create();
        for ($i = 0; $i < $count; $i++) {
            $user->notify(new EventCancelledNotification($event, "Reason #{$i}"));
        }
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/notifications')->assertStatus(401);
    }

    public function test_index_returns_only_my_notifications(): void
    {
        $userA = $this->authedUser();
        $userB = $this->authedUser();
        $this->notify($userA, 2);
        $this->notify($userB, 3);

        Sanctum::actingAs($userA);

        $this->getJson('/api/me/notifications')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_response_structure(): void
    {
        $user = $this->authedUser();
        $this->notify($user);

        Sanctum::actingAs($user);

        $this->getJson('/api/me/notifications')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'type', 'payload' => ['type', 'event_title'], 'read_at', 'is_read', 'created_at']],
            ])
            ->assertJsonPath('data.0.is_read', false)
            ->assertJsonPath('data.0.payload.type', 'event_cancelled');
    }

    public function test_unread_only_filter(): void
    {
        $user = $this->authedUser();
        $this->notify($user, 3);
        // Mark one as read.
        $user->notifications()->first()->markAsRead();

        Sanctum::actingAs($user);

        $this->getJson('/api/me/notifications?unread_only=1')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_unread_count_endpoint(): void
    {
        $user = $this->authedUser();
        $this->notify($user, 3);
        $user->notifications()->first()->markAsRead();

        Sanctum::actingAs($user);

        $this->getJson('/api/me/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('data.count', 2);
    }

    public function test_mark_one_as_read(): void
    {
        $user = $this->authedUser();
        $this->notify($user);
        $notif = $user->notifications()->first();

        Sanctum::actingAs($user);

        $this->patchJson("/api/me/notifications/{$notif->id}/read")
            ->assertOk()
            ->assertJsonPath('data.is_read', true);

        $this->assertNotNull($user->notifications()->find($notif->id)->read_at);
    }

    public function test_cannot_mark_someone_elses_notification(): void
    {
        $userA = $this->authedUser();
        $userB = $this->authedUser();
        $this->notify($userB);
        $other = $userB->notifications()->first();

        Sanctum::actingAs($userA);

        $this->patchJson("/api/me/notifications/{$other->id}/read")->assertStatus(404);
    }

    public function test_mark_all_as_read(): void
    {
        $user = $this->authedUser();
        $this->notify($user, 5);

        Sanctum::actingAs($user);

        $this->postJson('/api/me/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('data.marked_count', 5);

        $this->assertSame(0, $user->unreadNotifications()->count());
    }

    public function test_destroy_one(): void
    {
        $user = $this->authedUser();
        $this->notify($user);
        $notif = $user->notifications()->first();

        Sanctum::actingAs($user);

        $this->deleteJson("/api/me/notifications/{$notif->id}")->assertNoContent();
        $this->assertSame(0, $user->notifications()->count());
    }
}
