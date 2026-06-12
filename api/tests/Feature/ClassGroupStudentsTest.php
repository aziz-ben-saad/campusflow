<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClassGroupStudentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    // ───── auth / role ─────

    public function test_unauthenticated_returns_401(): void
    {
        $group = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$group->id}/students")->assertUnauthorized();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $group = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$group->id}/students")->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $group = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$group->id}/students")->assertForbidden();
    }

    // ───── happy path ─────

    public function test_admin_lists_students_of_a_class_group(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();

        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        $other = Student::factory()->create();

        Enrollment::factory()->for($studentA)->create(['class_group_id' => $group->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $group->id]);
        // 'other' is enrolled in a DIFFERENT group, must not appear.
        Enrollment::factory()->for($other)->create();

        $response = $this->getJson("/api/class-groups/{$group->id}/students")->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->sort()->values()->all();
        $this->assertEquals(collect([$studentA->id, $studentB->id])->sort()->values()->all(), $ids);
        $this->assertCount(2, $response->json('data'));
    }

    public function test_agent_can_list_students(): void
    {
        Sanctum::actingAs($this->agent());
        $group = ClassGroup::factory()->create();
        $student = Student::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        $this->getJson("/api/class-groups/{$group->id}/students")
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_response_includes_student_user(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $student = Student::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);

        $this->getJson("/api/class-groups/{$group->id}/students")
            ->assertOk()
            ->assertJsonPath('data.0.user.id', $student->user_id)
            ->assertJsonPath('data.0.student_number', $student->student_number);
    }

    public function test_filter_by_academic_year_id(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        $year2025 = AcademicYear::factory()->create();
        $year2026 = AcademicYear::factory()->create();

        $studentOld = Student::factory()->create();
        $studentNew = Student::factory()->create();

        Enrollment::factory()->for($studentOld)->create([
            'class_group_id' => $group->id,
            'academic_year_id' => $year2025->id,
        ]);
        Enrollment::factory()->for($studentNew)->create([
            'class_group_id' => $group->id,
            'academic_year_id' => $year2026->id,
        ]);

        $response = $this->getJson("/api/class-groups/{$group->id}/students?academic_year_id={$year2026->id}")
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();
        $this->assertEquals([$studentNew->id], $ids);
    }

    public function test_pagination_per_page_clamped_to_100(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();
        Enrollment::factory()->count(3)->create(['class_group_id' => $group->id]);

        $response = $this->getJson("/api/class-groups/{$group->id}/students?per_page=500")->assertOk();
        $this->assertLessThanOrEqual(100, $response->json('meta.per_page'));
    }

    public function test_empty_group_returns_empty_collection(): void
    {
        Sanctum::actingAs($this->admin());
        $group = ClassGroup::factory()->create();

        $this->getJson("/api/class-groups/{$group->id}/students")
            ->assertOk()
            ->assertJsonPath('data', []);
    }
}
