<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Level;
use App\Models\Setting;
use App\Models\Specialty;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DistributeClassGroupsTest extends TestCase
{
    use RefreshDatabase;

    protected AcademicYear $year;
    protected Department $department;
    protected Level $level;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);

        $this->year = AcademicYear::factory()->create(['name' => '2025-2026']);
        $this->department = Department::factory()->create(['code' => 'INFO']);
        $this->level = Level::factory()->create(['name' => 'L1', 'rank' => 1]);
    }

    private function admin(): User
    {
        return tap(User::factory()->create())->assignRole('admin');
    }

    private function agent(): User
    {
        return tap(User::factory()->create())->assignRole('agent');
    }

    private function makeEnrollments(int $n, ?Specialty $specialty = null): array
    {
        $rows = [];
        for ($i = 0; $i < $n; $i++) {
            $student = Student::factory()->create();
            $rows[] = Enrollment::create([
                'student_id' => $student->id,
                'academic_year_id' => $this->year->id,
                'department_id' => $this->department->id,
                'specialty_id' => $specialty?->id,
                'level_id' => $this->level->id,
                'status' => 'enrolled',
            ]);
        }
        return $rows;
    }

    private function defaultBucket(): array
    {
        return [
            'academic_year_id' => $this->year->id,
            'department_id' => $this->department->id,
            'specialty_id' => null,
            'level_id' => $this->level->id,
        ];
    }

    public function test_requires_authentication(): void
    {
        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertStatus(401);
    }

    public function test_only_admin_can_distribute_not_agent(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertStatus(403);
    }

    public function test_validates_required_and_exists(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['academic_year_id', 'department_id', 'level_id']);

        $this->postJson('/api/class-groups/distribute', [
            'academic_year_id' => 9999,
            'department_id' => 9999,
            'level_id' => 9999,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['academic_year_id', 'department_id', 'level_id']);
    }

    public function test_creates_one_group_when_enrollments_fit_within_default_size(): void
    {
        Setting::set('default_group_size', 25);
        $this->makeEnrollments(3);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.assigned', 3)
            ->assertJsonPath('data.created_groups', 1)
            ->assertJsonPath('data.group_size', 25);

        $this->assertSame(1, ClassGroup::query()->count());
        $this->assertSame(3, Enrollment::whereNotNull('class_group_id')->count());
    }

    public function test_creates_multiple_groups_when_enrollments_exceed_capacity(): void
    {
        Setting::set('default_group_size', 5);
        $this->makeEnrollments(12);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.assigned', 12)
            ->assertJsonPath('data.created_groups', 3);

        $this->assertSame(3, ClassGroup::query()->count());

        $names = ClassGroup::query()->orderBy('name')->pluck('name')->all();
        $this->assertSame(['L1-INFO-A', 'L1-INFO-B', 'L1-INFO-C'], $names);
    }

    public function test_is_idempotent_without_force(): void
    {
        Setting::set('default_group_size', 25);
        $this->makeEnrollments(3);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())->assertOk();
        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.assigned', 0)
            ->assertJsonPath('data.created_groups', 0);

        $this->assertSame(1, ClassGroup::query()->count());
    }

    public function test_force_reassigns_existing(): void
    {
        Setting::set('default_group_size', 25);
        $this->makeEnrollments(3);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())->assertOk();

        $this->postJson('/api/class-groups/distribute', array_merge($this->defaultBucket(), ['force' => true]))
            ->assertOk()
            ->assertJsonPath('data.assigned', 3);

        // Existing group reused (no new group created)
        $this->assertSame(1, ClassGroup::query()->count());
        $this->assertSame(3, Enrollment::whereNotNull('class_group_id')->count());
    }

    public function test_fills_existing_partial_groups_before_creating_new(): void
    {
        Setting::set('default_group_size', 5);
        // Pre-existing group with capacity 5, currently empty
        ClassGroup::create([
            'name' => 'L1-INFO-A',
            'department_id' => $this->department->id,
            'specialty_id' => null,
            'academic_year_id' => $this->year->id,
            'level_id' => $this->level->id,
            'capacity' => 5,
        ]);
        $this->makeEnrollments(7);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.assigned', 7)
            ->assertJsonPath('data.created_groups', 1);

        $this->assertSame(2, ClassGroup::query()->count());
        $names = ClassGroup::query()->orderBy('name')->pluck('name')->all();
        $this->assertSame(['L1-INFO-A', 'L1-INFO-B'], $names);
    }

    public function test_specialty_buckets_are_separate_from_tronc_commun(): void
    {
        Setting::set('default_group_size', 25);
        $specialty = Specialty::factory()->for($this->department)->create(['code' => 'GL']);

        $this->makeEnrollments(2); // tronc-commun
        $this->makeEnrollments(3, $specialty); // specialty

        Sanctum::actingAs($this->admin());

        // Distribute the tronc-commun bucket only
        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.assigned', 2);

        // Specialty enrollments untouched
        $this->assertSame(
            3,
            Enrollment::where('specialty_id', $specialty->id)
                ->whereNull('class_group_id')
                ->count(),
        );

        // Tronc-commun groups have no specialty
        $this->assertSame(
            1,
            ClassGroup::whereNull('specialty_id')->count(),
        );
    }

    public function test_does_not_touch_other_buckets(): void
    {
        Setting::set('default_group_size', 25);
        $otherYear = AcademicYear::factory()->create(['name' => '2024-2025']);

        // Two enrollments in the target bucket
        $this->makeEnrollments(2);

        // One enrollment in a different academic year
        $otherStudent = Student::factory()->create();
        Enrollment::create([
            'student_id' => $otherStudent->id,
            'academic_year_id' => $otherYear->id,
            'department_id' => $this->department->id,
            'specialty_id' => null,
            'level_id' => $this->level->id,
        ]);

        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.assigned', 2);

        $this->assertSame(
            1,
            Enrollment::where('academic_year_id', $otherYear->id)
                ->whereNull('class_group_id')
                ->count(),
        );
    }

    public function test_uses_setting_default_group_size(): void
    {
        Setting::set('default_group_size', 3);
        $this->makeEnrollments(5);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/class-groups/distribute', $this->defaultBucket())
            ->assertOk()
            ->assertJsonPath('data.group_size', 3)
            ->assertJsonPath('data.created_groups', 2);

        // Capacity of newly created groups should be 3
        $this->assertSame(3, ClassGroup::orderBy('name')->first()->capacity);
    }
}
