<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\News;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SoftDeleteNewsAndEventsTest extends TestCase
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

    // ───── News soft-delete ─────

    public function test_destroying_news_soft_deletes_and_hides_from_default_listings(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $news = News::factory()->create(['author_id' => $admin->id, 'published_at' => now()->subDay()]);

        $this->deleteJson("/api/news/{$news->id}")->assertNoContent();

        // Row still exists with deleted_at set.
        $this->assertSoftDeleted('news', ['id' => $news->id]);

        // Default index does not return it.
        $listed = collect($this->getJson('/api/news')->assertOk()->json('data'))->pluck('id');
        $this->assertFalse($listed->contains($news->id));
    }

    public function test_admin_can_browse_trashed_news_via_filter(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $news = News::factory()->create(['author_id' => $admin->id, 'published_at' => now()->subDay()]);
        $news->delete();

        $listed = collect($this->getJson('/api/news?filter=trashed')->assertOk()->json('data'))->pluck('id');
        $this->assertTrue($listed->contains($news->id));
    }

    public function test_admin_can_restore_a_trashed_news_article(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $news = News::factory()->create(['author_id' => $admin->id, 'published_at' => now()->subDay()]);
        $news->delete();

        $this->postJson("/api/news/{$news->id}/restore")
            ->assertOk()
            ->assertJsonPath('data.id', $news->id);

        $this->assertNull(News::find($news->id)->deleted_at);
    }

    public function test_agent_cannot_restore_a_trashed_news_article(): void
    {
        $admin = $this->admin();
        $news = News::factory()->create(['author_id' => $admin->id, 'published_at' => now()->subDay()]);
        $news->delete();

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/news/{$news->id}/restore")->assertForbidden();
    }

    public function test_student_cannot_browse_trashed_news(): void
    {
        $admin = $this->admin();
        $news = News::factory()->create(['author_id' => $admin->id, 'published_at' => now()->subDay()]);
        $news->delete();

        Sanctum::actingAs($this->studentUser());
        // Even with the filter, students never see trashed (the filter branch is staff-only).
        $listed = collect($this->getJson('/api/news?filter=trashed')->assertOk()->json('data'))->pluck('id');
        $this->assertFalse($listed->contains($news->id));
    }

    // ───── Events soft-delete ─────

    public function test_destroying_event_soft_deletes_and_hides_from_default_listings(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $event = Event::factory()->create([
            'created_by' => $admin->id,
            'published_at' => now()->subDay(),
        ]);

        $this->deleteJson("/api/events/{$event->id}")->assertNoContent();

        $this->assertSoftDeleted('events', ['id' => $event->id]);

        $listed = collect($this->getJson('/api/events')->assertOk()->json('data'))->pluck('id');
        $this->assertFalse($listed->contains($event->id));
    }

    public function test_admin_can_browse_trashed_events_via_filter(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $event = Event::factory()->create([
            'created_by' => $admin->id,
            'published_at' => now()->subDay(),
        ]);
        $event->delete();

        $listed = collect($this->getJson('/api/events?filter=trashed')->assertOk()->json('data'))->pluck('id');
        $this->assertTrue($listed->contains($event->id));
    }

    public function test_admin_can_restore_a_trashed_event(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $event = Event::factory()->create([
            'created_by' => $admin->id,
            'published_at' => now()->subDay(),
        ]);
        $event->delete();

        $this->postJson("/api/events/{$event->id}/restore")
            ->assertOk()
            ->assertJsonPath('data.id', $event->id);

        $this->assertNull(Event::find($event->id)->deleted_at);
    }

    public function test_agent_cannot_restore_a_trashed_event(): void
    {
        $admin = $this->admin();
        $event = Event::factory()->create([
            'created_by' => $admin->id,
            'published_at' => now()->subDay(),
        ]);
        $event->delete();

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/events/{$event->id}/restore")->assertForbidden();
    }
}
