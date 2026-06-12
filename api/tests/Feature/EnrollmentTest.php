<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Level;
use App\Models\Specialty;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EnrollmentTest extends TestCase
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

    private function agent(): User
    {
        return tap(User::factory()->create())->assignRole('agent');
    }

    private function student(): User
    {
        return tap(User::factory()->create())->assignRole('student');
    }

    // ===== INDEX =====

    public function test_index_requires_authentication(): void
    {
        $this->getJson('/api/enrollments')->assertStatus(401);
    }

    public function test_student_role_cannot_list_enrollments(): void
    {
        Sanctum::actingAs($this->student());
        $this->getJson('/api/enrollments')->assertStatus(403);
    }

    public function test_admin_can_list_enrollments(): void
    {
        Enrollment::factory()->count(3)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/enrollments')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [[
                    'id', 'student_id', 'academic_year_id', 'department_id', 'level_id',
                    'student' => ['id', 'student_number'],
                    'academic_year' => ['id', 'name'],
                    'department' => ['id', 'name'],
                    'level' => ['id', 'name'],
                ]],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_index_filters_by_student_id(): void
    {
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Enrollment::factory()->count(2)->for($studentA)->create();
        Enrollment::factory()->count(3)->for($studentB)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson("/api/enrollments?student_id={$studentA->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_filters_by_academic_year_id(): void
    {
        $year2024 = AcademicYear::factory()->create();
        $year2025 = AcademicYear::factory()->create();
        Enrollment::factory()->count(2)->for($year2024, 'academicYear')->create();
        Enrollment::factory()->count(4)->for($year2025, 'academicYear')->create();
        Sanctum::actingAs($this->admin());

        $this->getJson("/api/enrollments?academic_year_id={$year2025->id}")
            ->assertOk()
            ->assertJsonCount(4, 'data');
    }

    public function test_index_eager_loads_relations_no_n_plus_1(): void
    {
        Enrollment::factory()->count(10)->create();
        Sanctum::actingAs($this->admin());

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/enrollments?per_page=10')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(
            15,
            $count,
            "Enrollment index ran {$count} queries — likely an N+1 across student/academicYear/department/specialty/level.",
        );
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $enrollment = Enrollment::factory()->create();
        $this->getJson("/api/enrollments/{$enrollment->id}")->assertStatus(401);
    }

    public function test_admin_can_show_enrollment_with_relations(): void
    {
        $enrollment = Enrollment::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->getJson("/api/enrollments/{$enrollment->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $enrollment->id)
            ->assertJsonPath('data.student.id', $enrollment->student_id)
            ->assertJsonPath('data.department.id', $enrollment->department_id);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $this->postJson('/api/enrollments', [])->assertStatus(401);
    }

    public function test_store_validates_required_and_exists(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/enrollments', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['student_id', 'academic_year_id', 'department_id', 'level_id']);

        $this->postJson('/api/enrollments', [
            'student_id' => 9999,
            'academic_year_id' => 9999,
            'department_id' => 9999,
            'level_id' => 9999,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['student_id', 'academic_year_id', 'department_id', 'level_id']);
    }

    public function test_store_enforces_unique_student_per_academic_year(): void
    {
        $student = Student::factory()->create();
        $year = AcademicYear::factory()->create();
        Enrollment::factory()
            ->for($student)
            ->for($year, 'academicYear')
            ->create();
        Sanctum::actingAs($this->admin());

        $payload = [
            'student_id' => $student->id,
            'academic_year_id' => $year->id,
            'department_id' => Department::factory()->create()->id,
            'level_id' => Level::factory()->create()->id,
        ];

        $this->postJson('/api/enrollments', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['student_id']);
    }

    public function test_specialty_id_is_optional(): void
    {
        Sanctum::actingAs($this->admin());
        $payload = [
            'student_id' => Student::factory()->create()->id,
            'academic_year_id' => AcademicYear::factory()->create()->id,
            'department_id' => Department::factory()->create()->id,
            'level_id' => Level::factory()->create()->id,
        ];

        $this->postJson('/api/enrollments', $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.specialty_id', null);
    }

    public function test_admin_can_create_enrollment_with_specialty(): void
    {
        Sanctum::actingAs($this->admin());
        $student = Student::factory()->create();
        $year = AcademicYear::factory()->create();
        $department = Department::factory()->create();
        $specialty = Specialty::factory()->for($department)->create();
        $level = Level::factory()->create();

        $this->postJson('/api/enrollments', [
            'student_id' => $student->id,
            'academic_year_id' => $year->id,
            'department_id' => $department->id,
            'specialty_id' => $specialty->id,
            'level_id' => $level->id,
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.specialty.id', $specialty->id);
    }

    // ===== HISTORIZATION =====

    public function test_a_student_can_have_multiple_enrollments_across_years(): void
    {
        $student = Student::factory()->create();
        $year2024 = AcademicYear::factory()->create();
        $year2025 = AcademicYear::factory()->create();
        $department = Department::factory()->create();
        $level = Level::factory()->create();

        Enrollment::create([
            'student_id' => $student->id,
            'academic_year_id' => $year2024->id,
            'department_id' => $department->id,
            'level_id' => $level->id,
        ]);
        Enrollment::create([
            'student_id' => $student->id,
            'academic_year_id' => $year2025->id,
            'department_id' => $department->id,
            'level_id' => $level->id,
        ]);

        $this->assertSame(2, $student->enrollments()->count());
    }

    // ===== UPDATE =====

    public function test_admin_can_assign_specialty_to_existing_enrollment(): void
    {
        $enrollment = Enrollment::factory()->create(['specialty_id' => null]);
        $specialty = Specialty::factory()
            ->for(Department::find($enrollment->department_id))
            ->create();
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/enrollments/{$enrollment->id}", [
            'specialty_id' => $specialty->id,
        ])
            ->assertOk()
            ->assertJsonPath('data.specialty.id', $specialty->id);
    }

    // ===== DESTROY + cascade =====

    public function test_admin_can_destroy_enrollment(): void
    {
        $enrollment = Enrollment::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/enrollments/{$enrollment->id}")->assertNoContent();
        $this->assertDatabaseMissing('enrollments', ['id' => $enrollment->id]);
    }

    public function test_deleting_student_cascades_enrollments(): void
    {
        $student = Student::factory()->create();
        Enrollment::factory()->count(2)->for($student)->create();

        $student->user->delete();

        $this->assertDatabaseMissing('students', ['id' => $student->id]);
        $this->assertDatabaseMissing('enrollments', ['student_id' => $student->id]);
    }
}
