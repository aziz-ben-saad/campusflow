<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AvatarTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    public function test_unauthenticated_cannot_upload(): void
    {
        $this->postJson('/api/me/avatar', [])->assertUnauthorized();
    }

    public function test_authed_user_can_upload_a_jpg(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/me/avatar', [
            'avatar' => UploadedFile::fake()->create('me.jpg', 50, 'image/jpeg'),
        ])->assertOk();

        $this->assertNotNull($response->json('data.avatar_url'));
        $this->assertNotNull($user->fresh()->avatar_path);
        Storage::disk('local')->assertExists($user->fresh()->avatar_path);
    }

    public function test_validation_rejects_non_image(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        Sanctum::actingAs($user);

        $this->postJson('/api/me/avatar', [
            'avatar' => UploadedFile::fake()->create('virus.exe', 50, 'application/x-msdownload'),
        ])->assertUnprocessable()->assertJsonValidationErrors(['avatar']);
    }

    public function test_validation_rejects_oversize(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        Sanctum::actingAs($user);

        $this->postJson('/api/me/avatar', [
            'avatar' => UploadedFile::fake()->create('big.jpg', 3000, 'image/jpeg'), // 3MB > 2MB cap
        ])->assertUnprocessable()->assertJsonValidationErrors(['avatar']);
    }

    public function test_uploading_replaces_old_avatar_file(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        Sanctum::actingAs($user);

        $this->postJson('/api/me/avatar', ['avatar' => UploadedFile::fake()->create('one.jpg', 50, 'image/jpeg')])->assertOk();
        $oldPath = $user->fresh()->avatar_path;

        $this->postJson('/api/me/avatar', ['avatar' => UploadedFile::fake()->create('two.jpg', 50, 'image/jpeg')])->assertOk();
        $newPath = $user->fresh()->avatar_path;

        $this->assertNotSame($oldPath, $newPath);
        Storage::disk('local')->assertMissing($oldPath);
        Storage::disk('local')->assertExists($newPath);
    }

    public function test_delete_removes_avatar(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        Sanctum::actingAs($user);

        $this->postJson('/api/me/avatar', ['avatar' => UploadedFile::fake()->create('me.jpg', 50, 'image/jpeg')])->assertOk();
        $path = $user->fresh()->avatar_path;
        $this->assertNotNull($path);

        $this->deleteJson('/api/me/avatar')->assertOk();
        $this->assertNull($user->fresh()->avatar_path);
        Storage::disk('local')->assertMissing($path);
    }

    public function test_can_view_other_user_avatar_when_authed(): void
    {
        $owner = User::factory()->create();
        Sanctum::actingAs($owner);
        $this->postJson('/api/me/avatar', ['avatar' => UploadedFile::fake()->create('me.jpg', 50, 'image/jpeg')]);

        $viewer = tap(User::factory()->create())->assignRole('student');
        Sanctum::actingAs($viewer);

        $this->get("/api/users/{$owner->id}/avatar")->assertOk();
    }
}
