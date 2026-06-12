<?php

namespace Tests\Feature;

use App\Models\News;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NewsTest extends TestCase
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
        $this->getJson('/api/news')->assertStatus(401);
    }

    public function test_unauthenticated_store_returns_401(): void
    {
        $this->postJson('/api/news', [])->assertStatus(401);
    }

    public function test_student_can_list_published_news(): void
    {
        News::factory()->count(3)->create(); // factory defaults to published in past
        Sanctum::actingAs($this->student());

        $this->getJson('/api/news')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_student_does_not_see_drafts_or_future_scheduled(): void
    {
        News::factory()->create(); // published
        News::factory()->draft()->create();
        News::factory()->scheduled()->create();

        Sanctum::actingAs($this->student());

        $this->getJson('/api/news')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_staff_sees_all_news(): void
    {
        News::factory()->create();
        News::factory()->draft()->create();
        News::factory()->scheduled()->create();

        Sanctum::actingAs($this->agent());

        $this->getJson('/api/news')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_staff_filter_drafts(): void
    {
        News::factory()->count(2)->create();
        $draft = News::factory()->draft()->create();

        Sanctum::actingAs($this->admin());

        $response = $this->getJson('/api/news?filter=drafts')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $draft->id);
    }

    public function test_student_cannot_show_draft_returns_404(): void
    {
        $draft = News::factory()->draft()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/news/{$draft->id}")->assertStatus(404);
    }

    public function test_staff_can_show_draft(): void
    {
        $draft = News::factory()->draft()->create();
        Sanctum::actingAs($this->agent());

        $this->getJson("/api/news/{$draft->id}")
            ->assertOk()
            ->assertJsonPath('data.is_draft', true);
    }

    public function test_student_cannot_create_news(): void
    {
        Sanctum::actingAs($this->student());

        $this->postJson('/api/news', [
            'title' => 'Tentative',
            'body' => 'lorem',
        ])->assertStatus(403);
    }

    public function test_admin_can_create_news_and_author_is_set(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $this->postJson('/api/news', [
            'title' => 'Annonce importante',
            'excerpt' => 'Petit résumé.',
            'body' => 'Corps du message.',
            'published_at' => now()->toISOString(),
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.title', 'Annonce importante')
            ->assertJsonPath('data.author_id', $admin->id)
            ->assertJsonPath('data.is_published', true);

        $this->assertDatabaseHas('news', ['title' => 'Annonce importante', 'author_id' => $admin->id]);
    }

    public function test_agent_can_create_draft(): void
    {
        $agent = $this->agent();
        Sanctum::actingAs($agent);

        $this->postJson('/api/news', [
            'title' => 'Brouillon',
            'body' => 'WIP',
            'published_at' => null,
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.is_draft', true);
    }

    public function test_validation_requires_title_and_body(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/news', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title', 'body']);
    }

    public function test_admin_can_update_news(): void
    {
        $news = News::factory()->create(['title' => 'Old']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/news/{$news->id}", ['title' => 'New'])
            ->assertOk()
            ->assertJsonPath('data.title', 'New');

        $this->assertDatabaseHas('news', ['id' => $news->id, 'title' => 'New']);
    }

    public function test_admin_can_publish_a_draft_via_update(): void
    {
        $draft = News::factory()->draft()->create();
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/news/{$draft->id}", [
            'published_at' => now()->toISOString(),
        ])
            ->assertOk()
            ->assertJsonPath('data.is_published', true);
    }

    public function test_admin_can_delete_news(): void
    {
        $news = News::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/news/{$news->id}")->assertNoContent();
        // Soft delete since 2026-05-07 — row remains with deleted_at set, restorable.
        $this->assertSoftDeleted('news', ['id' => $news->id]);
    }

    public function test_index_orders_by_published_at_desc(): void
    {
        $old = News::factory()->create(['published_at' => now()->subDays(10)]);
        $newest = News::factory()->create(['published_at' => now()->subHour()]);
        $middle = News::factory()->create(['published_at' => now()->subDay()]);

        Sanctum::actingAs($this->student());

        $response = $this->getJson('/api/news')->assertOk();
        $this->assertSame($newest->id, $response->json('data.0.id'));
        $this->assertSame($middle->id, $response->json('data.1.id'));
        $this->assertSame($old->id, $response->json('data.2.id'));
    }

    public function test_no_n_plus_one_on_index(): void
    {
        News::factory()->count(10)->create();
        Sanctum::actingAs($this->admin());

        \DB::flushQueryLog();
        \DB::enableQueryLog();
        $this->getJson('/api/news?per_page=10')->assertOk();
        $count = count(\DB::getQueryLog());
        \DB::disableQueryLog();

        $this->assertLessThan(8, $count, "Index ran {$count} queries — likely N+1.");
    }
}
