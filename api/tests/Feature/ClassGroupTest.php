<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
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

class ClassGroupTest extends TestCase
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

    private function validStorePayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'L1-INFO-A',
            'department_id' => Department::factory()->create()->id,
            'specialty_id' => null,
            'academic_year_id' => AcademicYear::factory()->create()->id,
            'level_id' => Level::factory()->create()->id,
            'capacity' => 25,
        ], $overrides);
    }

    // ===== INDEX =====

    public function test_index_requires_authentication(): void
    {
        $this->getJson('/api/class-groups')->assertStatus(401);
    }

    public function test_authenticated_user_can_list_class_groups(): void
    {
        ClassGroup::factory()->count(3)->create();
        Sanctum::actingAs($this->student());

        $this->getJson('/api/class-groups')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'capacity', 'department', 'level']],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_index_filters_by_academic_year(): void
    {
        $year2024 = AcademicYear::factory()->create();
        $year2025 = AcademicYear::factory()->create();
        ClassGroup::factory()->count(2)->for($year2024, 'academicYear')->create();
        ClassGroup::factory()->count(4)->for($year2025, 'academicYear')->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/class-groups?academic_year_id={$year2025->id}")
            ->assertOk()
            ->assertJsonCount(4, 'data');
    }

    public function test_index_eager_loads_relations_no_n_plus_1(): void
    {
        ClassGroup::factory()->count(10)->create();
        Sanctum::actingAs($this->admin());

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/class-groups?per_page=10')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(
            12,
            $count,
            "ClassGroup index ran {$count} queries — likely N+1 across department/specialty/academicYear/level.",
        );
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $group = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$group->id}")->assertStatus(401);
    }

    public function test_show_returns_with_relations(): void
    {
        $group = ClassGroup::factory()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/class-groups/{$group->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $group->id)
            ->assertJsonPath('data.department.id', $group->department_id);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $this->postJson('/api/class-groups', $this->validStorePayload())
            ->assertStatus(401);
    }

    public function test_non_admin_cannot_store(): void
    {
        Sanctum::actingAs($this->student());
        $this->postJson('/api/class-groups', $this->validStorePayload())
            ->assertStatus(403);
    }

    public function test_store_validates_required_and_exists(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'department_id', 'academic_year_id', 'level_id', 'capacity']);
    }

    public function test_store_validates_unique_name_within_academic_year(): void
    {
        $year = AcademicYear::factory()->create();
        ClassGroup::factory()->for($year, 'academicYear')->create(['name' => 'L1-INFO-A']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups', $this->validStorePayload([
            'name' => 'L1-INFO-A',
            'academic_year_id' => $year->id,
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_store_allows_same_name_in_different_academic_year(): void
    {
        $year2024 = AcademicYear::factory()->create();
        $year2025 = AcademicYear::factory()->create();
        ClassGroup::factory()->for($year2024, 'academicYear')->create(['name' => 'L1-INFO-A']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups', $this->validStorePayload([
            'name' => 'L1-INFO-A',
            'academic_year_id' => $year2025->id,
        ]))->assertStatus(201);
    }

    public function test_store_validates_capacity_min_1(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups', $this->validStorePayload(['capacity' => 0]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['capacity']);
    }

    public function test_admin_can_store(): void
    {
        Sanctum::actingAs($this->admin());
        $payload = $this->validStorePayload(['capacity' => 30]);

        $this->postJson('/api/class-groups', $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'L1-INFO-A')
            ->assertJsonPath('data.capacity', 30);

        $this->assertDatabaseHas('class_groups', ['name' => 'L1-INFO-A', 'capacity' => 30]);
    }

    public function test_admin_can_store_with_specialty(): void
    {
        $department = Department::factory()->create();
        $specialty = Specialty::factory()->for($department)->create();
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups', $this->validStorePayload([
            'name' => 'L2-INFO-GL-A',
            'department_id' => $department->id,
            'specialty_id' => $specialty->id,
        ]))
            ->assertStatus(201)
            ->assertJsonPath('data.specialty.id', $specialty->id);
    }

    // ===== UPDATE =====

    public function test_non_admin_cannot_update(): void
    {
        $group = ClassGroup::factory()->create();
        Sanctum::actingAs($this->student());

        $this->putJson("/api/class-groups/{$group->id}", ['capacity' => 30])
            ->assertStatus(403);
    }

    public function test_admin_can_update_capacity(): void
    {
        $group = ClassGroup::factory()->create(['capacity' => 25]);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/class-groups/{$group->id}", ['capacity' => 30])
            ->assertOk()
            ->assertJsonPath('data.capacity', 30);
    }

    // ===== DESTROY =====

    public function test_non_admin_cannot_destroy(): void
    {
        $group = ClassGroup::factory()->create();
        Sanctum::actingAs($this->student());

        $this->deleteJson("/api/class-groups/{$group->id}")->assertStatus(403);
    }

    public function test_admin_can_destroy(): void
    {
        $group = ClassGroup::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/class-groups/{$group->id}")->assertNoContent();
        $this->assertDatabaseMissing('class_groups', ['id' => $group->id]);
    }

    public function test_destroy_blocked_with_422_when_group_has_course_sessions(): void
    {
        $group = ClassGroup::factory()->create();
        \App\Models\CourseSession::factory()->create(['class_group_id' => $group->id]);
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/class-groups/{$group->id}")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['class_group']);

        $this->assertDatabaseHas('class_groups', ['id' => $group->id]);
    }

    // ===== ENROLLMENT integration =====

    public function test_deleting_class_group_nulls_enrollment_class_group_id(): void
    {
        $group = ClassGroup::factory()->create();
        $student = Student::factory()->create();
        $enrollment = Enrollment::factory()
            ->for($student)
            ->for($group->academicYear, 'academicYear')
            ->create([
                'department_id' => $group->department_id,
                'level_id' => $group->level_id,
                'class_group_id' => $group->id,
            ]);

        $group->delete();

        $this->assertDatabaseHas('enrollments', [
            'id' => $enrollment->id,
            'class_group_id' => null,
        ]);
    }

    public function test_can_assign_class_group_to_existing_enrollment(): void
    {
        $student = Student::factory()->create();
        $year = AcademicYear::factory()->create();
        $department = Department::factory()->create();
        $level = Level::factory()->create();
        $enrollment = Enrollment::factory()
            ->for($student)
            ->for($year, 'academicYear')
            ->create([
                'department_id' => $department->id,
                'level_id' => $level->id,
                'class_group_id' => null,
            ]);
        $group = ClassGroup::factory()
            ->for($department)
            ->for($year, 'academicYear')
            ->for($level)
            ->create();
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/enrollments/{$enrollment->id}", [
            'class_group_id' => $group->id,
        ])
            ->assertOk()
            ->assertJsonPath('data.class_group.id', $group->id);
    }
}
