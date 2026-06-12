<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentSearchTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }

    public function test_search_by_student_number(): void
    {
        Sanctum::actingAs($this->admin());

        $hit = Student::factory()->create(['student_number' => '20240001']);
        Student::factory()->create(['student_number' => '20240002']);
        Student::factory()->create(['student_number' => '20240003']);

        $ids = collect($this->getJson('/api/students?search=20240001')->assertOk()->json('data'))
            ->pluck('id')->all();
        $this->assertEquals([$hit->id], $ids);
    }

    public function test_search_by_user_name_fragment(): void
    {
        Sanctum::actingAs($this->admin());

        $alice = User::factory()->create(['name' => 'Imen Trabelsi']);
        $bob = User::factory()->create(['name' => 'Mohamed Ben Ali']);
        $hit = Student::factory()->create(['user_id' => $alice->id]);
        Student::factory()->create(['user_id' => $bob->id]);

        $ids = collect($this->getJson('/api/students?search=Imen')->assertOk()->json('data'))
            ->pluck('id')->all();
        $this->assertEquals([$hit->id], $ids);
    }

    public function test_search_by_cin(): void
    {
        Sanctum::actingAs($this->admin());

        $hit = Student::factory()->create(['cin' => '12345678']);
        Student::factory()->create(['cin' => '99999999']);

        $ids = collect($this->getJson('/api/students?search=12345678')->assertOk()->json('data'))
            ->pluck('id')->all();
        $this->assertEquals([$hit->id], $ids);
    }

    public function test_empty_search_param_falls_back_to_full_list(): void
    {
        Sanctum::actingAs($this->admin());

        Student::factory()->count(3)->create();

        $count = count($this->getJson('/api/students?search=')->assertOk()->json('data'));
        $this->assertSame(3, $count);
    }
}
