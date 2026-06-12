<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MeStudentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/student')->assertStatus(401);
    }

    public function test_user_without_student_row_returns_404(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);

        $this->getJson('/api/me/student')->assertStatus(404);
    }

    public function test_student_user_gets_their_record_with_user_loaded(): void
    {
        $student = Student::factory()->create();
        $student->user->assignRole('student');
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/student')
            ->assertOk()
            ->assertJsonPath('data.id', $student->id)
            ->assertJsonPath('data.student_number', $student->student_number)
            ->assertJsonPath('data.user.id', $student->user_id);
    }
}
