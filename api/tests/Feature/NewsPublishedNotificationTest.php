<?php

namespace Tests\Feature;

use App\Models\News;
use App\Models\User;
use App\Notifications\NewsPublishedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NewsPublishedNotificationTest extends TestCase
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
            'title' => 'Rentrée 2026',
            'body' => 'Le campus rouvre lundi 2026-09-15.',
            'published_at' => $publishedAt,
        ];
    }

    // ───── transitions ─────

    public function test_creating_a_published_article_notifies_everyone_except_author(): void
    {
        $author = $this->agent();
        $student = $this->studentUser();
        $teacher = $this->teacher();
        $otherAgent = $this->agent();

        Sanctum::actingAs($author);

        $this->postJson('/api/news', $this->payload(now()->subMinute()->toIso8601String()))
            ->assertCreated();

        // Author does NOT get notified.
        Notification::assertNotSentTo($author, NewsPublishedNotification::class);
        // Everyone else does.
        Notification::assertSentTo($student, NewsPublishedNotification::class);
        Notification::assertSentTo($teacher, NewsPublishedNotification::class);
        Notification::assertSentTo($otherAgent, NewsPublishedNotification::class);
    }

    public function test_creating_a_draft_does_not_notify(): void
    {
        $author = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($author);

        $this->postJson('/api/news', $this->payload(null))
            ->assertCreated();

        Notification::assertNotSentTo($student, NewsPublishedNotification::class);
    }

    public function test_publishing_a_draft_via_update_notifies_everyone(): void
    {
        $author = $this->agent();
        $student = $this->studentUser();
        $teacher = $this->teacher();
        Sanctum::actingAs($author);

        // Draft first.
        $news = News::factory()->create([
            'author_id' => $author->id,
            'published_at' => null,
        ]);

        $this->patchJson("/api/news/{$news->id}", [
            'published_at' => now()->subMinute()->toIso8601String(),
        ])->assertOk();

        Notification::assertSentTo($student, NewsPublishedNotification::class);
        Notification::assertSentTo($teacher, NewsPublishedNotification::class);
        Notification::assertNotSentTo($author, NewsPublishedNotification::class);
    }

    public function test_re_saving_an_already_published_article_does_not_notify_again(): void
    {
        $author = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($author);

        $news = News::factory()->create([
            'author_id' => $author->id,
            'published_at' => now()->subDay(),
        ]);

        $this->patchJson("/api/news/{$news->id}", ['title' => 'Coquille corrigée'])
            ->assertOk();

        Notification::assertNotSentTo($student, NewsPublishedNotification::class);
    }

    public function test_scheduling_in_the_future_does_not_notify_yet(): void
    {
        $author = $this->agent();
        $student = $this->studentUser();
        Sanctum::actingAs($author);

        $this->postJson('/api/news', $this->payload(now()->addDays(3)->toIso8601String()))
            ->assertCreated();

        // News is "scheduled", not yet published — isPublished() returns false until the date passes.
        Notification::assertNotSentTo($student, NewsPublishedNotification::class);
    }

    public function test_notification_payload_carries_the_news_metadata(): void
    {
        $author = $this->admin();
        $student = $this->studentUser();
        Sanctum::actingAs($author);

        $this->postJson('/api/news', [
            'title' => 'Examens reportés',
            'body' => 'Les examens du 12/06 sont reportés au 15/06.',
            'published_at' => now()->toIso8601String(),
        ])->assertCreated();

        Notification::assertSentTo(
            $student,
            NewsPublishedNotification::class,
            function (NewsPublishedNotification $notification) {
                $data = $notification->toDatabase($notification);
                return $data['type'] === 'news_published'
                    && $data['news_title'] === 'Examens reportés'
                    && isset($data['news_id'])
                    && isset($data['published_at']);
            },
        );
    }
}
