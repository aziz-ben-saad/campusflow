<?php

namespace Tests\Feature;

use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MeEnrollmentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/enrollments')->assertStatus(401);
    }

    public function test_user_without_student_row_returns_404(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        Sanctum::actingAs($admin);

        $this->getJson('/api/me/enrollments')->assertStatus(404);
    }

    public function test_student_only_sees_their_own_enrollments(): void
    {
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Enrollment::factory()->count(2)->for($studentA)->create();
        Enrollment::factory()->count(3)->for($studentB)->create();

        Sanctum::actingAs($studentA->user);

        $this->getJson('/api/me/enrollments')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_response_structure_includes_relations(): void
    {
        $student = Student::factory()->create();
        $enrollment = Enrollment::factory()->for($student)->create();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/me/enrollments')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'academic_year', 'department', 'level']],
            ])
            ->assertJsonPath('data.0.id', $enrollment->id)
            ->assertJsonPath('data.0.academic_year.id', $enrollment->academic_year_id);
    }
}
