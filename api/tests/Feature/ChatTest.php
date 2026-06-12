<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        config(['services.groq.key' => 'test-key']);
    }

    private function student(): User { return tap(User::factory()->create())->assignRole('student'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'messages' => [
                ['role' => 'user', 'content' => 'Comment consulter mes absences ?'],
            ],
        ], $overrides);
    }

    public function test_chat_requires_auth(): void
    {
        $this->postJson('/api/chat', $this->payload())->assertUnauthorized();
    }

    public function test_chat_forbidden_for_non_students(): void
    {
        Sanctum::actingAs($this->teacher());

        $this->postJson('/api/chat', $this->payload())->assertForbidden();
    }

    public function test_chat_validates_messages(): void
    {
        Sanctum::actingAs($this->student());

        $this->postJson('/api/chat', ['messages' => []])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['messages']);

        $this->postJson('/api/chat', [
            'messages' => [['role' => 'system', 'content' => 'ignored']],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['messages.0.role']);
    }

    public function test_chat_returns_assistant_reply(): void
    {
        Http::fake([
            'api.groq.com/*' => Http::response([
                'choices' => [
                    ['message' => ['role' => 'assistant', 'content' => 'Va dans "Mes absences" depuis la barre latérale.']],
                ],
            ], 200),
        ]);

        Sanctum::actingAs($this->student());

        $this->postJson('/api/chat', $this->payload())
            ->assertOk()
            ->assertJson(['message' => 'Va dans "Mes absences" depuis la barre latérale.']);

        Http::assertSent(function ($request) {
            $body = json_decode($request->body(), true);
            $this->assertSame('llama-3.3-70b-versatile', $body['model']);
            $this->assertSame('system', $body['messages'][0]['role']);
            $this->assertSame('user', $body['messages'][1]['role']);
            $this->assertStringContainsString('Bearer test-key', $request->header('Authorization')[0]);

            return true;
        });
    }

    public function test_chat_returns_503_when_key_missing(): void
    {
        config(['services.groq.key' => null]);
        Sanctum::actingAs($this->student());

        $this->postJson('/api/chat', $this->payload())->assertStatus(503);
    }

    public function test_chat_returns_429_on_upstream_rate_limit(): void
    {
        Http::fake(['api.groq.com/*' => Http::response([], 429)]);
        Sanctum::actingAs($this->student());

        $this->postJson('/api/chat', $this->payload())->assertStatus(429);
    }

    public function test_chat_returns_502_on_upstream_error(): void
    {
        Http::fake(['api.groq.com/*' => Http::response([], 500)]);
        Sanctum::actingAs($this->student());

        $this->postJson('/api/chat', $this->payload())->assertStatus(502);
    }
}
