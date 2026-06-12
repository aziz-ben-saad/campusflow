<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyBulletinTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/bulletin')->assertUnauthorized();
    }

    public function test_user_without_student_record_returns_404(): void
    {
        $user = tap(User::factory()->create())->assignRole('teacher');
        Sanctum::actingAs($user);

        $this->getJson('/api/me/bulletin')->assertNotFound();
    }

    public function test_returns_aggregated_grades_grouped_by_subject(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        $student = Student::factory()->create(['user_id' => $user->id]);
        Enrollment::factory()->for($student)->create();

        $algo = Subject::factory()->create(['name' => 'Algorithmique']);
        $math = Subject::factory()->create(['name' => 'Mathématiques']);

        $a1 = Assignment::factory()->published()->create(['subject_id' => $algo->id, 'max_score' => 20]);
        $a2 = Assignment::factory()->published()->create(['subject_id' => $algo->id, 'max_score' => 20]);
        $m1 = Assignment::factory()->published()->create(['subject_id' => $math->id, 'max_score' => 20]);

        Grade::factory()->create(['assignment_id' => $a1->id, 'student_id' => $student->id, 'score' => 16]);
        Grade::factory()->create(['assignment_id' => $a2->id, 'student_id' => $student->id, 'score' => 14]);
        Grade::factory()->create(['assignment_id' => $m1->id, 'student_id' => $student->id, 'score' => 12]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/me/bulletin')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'student' => ['id', 'name', 'student_number'],
                    'enrollment',
                    'subjects',
                    'global_average_on_20',
                ],
            ]);

        $subjects = $response->json('data.subjects');
        $this->assertCount(2, $subjects);

        // Algorithmique avg = (16 + 14) / 2 = 15
        $algoEntry = collect($subjects)->firstWhere('subject_name', 'Algorithmique');
        $this->assertEquals(15, $algoEntry['average']);
        $this->assertCount(2, $algoEntry['grades']);

        // Math avg = 12
        $mathEntry = collect($subjects)->firstWhere('subject_name', 'Mathématiques');
        $this->assertEquals(12, $mathEntry['average']);

        // Global = (15 + 12) / 2 = 13.5
        $this->assertEquals(13.5, $response->json('data.global_average_on_20'));
    }

    public function test_excludes_grades_from_unpublished_assignments(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        $student = Student::factory()->create(['user_id' => $user->id]);

        $publishedAssignment = Assignment::factory()->published()->create();
        $draftAssignment = Assignment::factory()->create(['published_at' => null]);

        Grade::factory()->create(['assignment_id' => $publishedAssignment->id, 'student_id' => $student->id, 'score' => 18]);
        Grade::factory()->create(['assignment_id' => $draftAssignment->id, 'student_id' => $student->id, 'score' => 5]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/me/bulletin')->assertOk();
        $subjects = $response->json('data.subjects');

        // Only the published grade should be visible.
        $allGrades = collect($subjects)->flatMap(fn ($s) => $s['grades']);
        $this->assertCount(1, $allGrades);
        $this->assertEquals(18, $allGrades->first()['score']);
    }

    public function test_empty_bulletin_when_no_published_grades(): void
    {
        $user = tap(User::factory()->create())->assignRole('student');
        Student::factory()->create(['user_id' => $user->id]);
        Sanctum::actingAs($user);

        $this->getJson('/api/me/bulletin')
            ->assertOk()
            ->assertJsonPath('data.subjects', [])
            ->assertJsonPath('data.global_average_on_20', null);
    }
}
