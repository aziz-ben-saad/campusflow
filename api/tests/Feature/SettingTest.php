<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SettingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User
    {
        return tap(User::factory()->create())->assignRole('admin');
    }

    private function student(): User
    {
        return tap(User::factory()->create())->assignRole('student');
    }

    public function test_index_requires_authentication(): void
    {
        $this->getJson('/api/settings')->assertStatus(401);
    }

    public function test_non_admin_cannot_list_settings(): void
    {
        Sanctum::actingAs($this->student());
        $this->getJson('/api/settings')->assertStatus(403);
    }

    public function test_admin_can_list_settings(): void
    {
        Setting::factory()->count(2)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'key', 'value']],
                'meta' => ['current_page'],
            ])
            ->assertJsonCount(2, 'data');
    }

    public function test_admin_can_create_setting(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/settings', ['key' => 'feature_flag_x', 'value' => 'on'])
            ->assertStatus(201)
            ->assertJsonPath('data.key', 'feature_flag_x');

        $this->assertDatabaseHas('settings', ['key' => 'feature_flag_x', 'value' => 'on']);
    }

    public function test_admin_can_update_setting(): void
    {
        $setting = Setting::factory()->create(['key' => 'k', 'value' => '1']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/settings/{$setting->id}", ['value' => '2'])
            ->assertOk()
            ->assertJsonPath('data.value', '2');
    }

    public function test_admin_can_destroy_setting(): void
    {
        $setting = Setting::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/settings/{$setting->id}")->assertNoContent();
        $this->assertDatabaseMissing('settings', ['id' => $setting->id]);
    }

    public function test_setting_get_int_helper_returns_default_when_missing(): void
    {
        $this->assertSame(25, Setting::getInt('default_group_size', 25));
    }

    public function test_setting_get_int_helper_returns_stored_value(): void
    {
        Setting::set('default_group_size', 30);

        $this->assertSame(30, Setting::getInt('default_group_size', 25));
    }
}
