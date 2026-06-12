<?php

namespace Tests\Feature;

use App\Models\Specialty;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SpecialtyHeadTeacherTest extends TestCase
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

    private function payload(?int $teacherId): array
    {
        return ['teacher_id' => $teacherId];
    }

    // ───── auth / role ─────

    public function test_unauthenticated_returns_401(): void
    {
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload(null))
            ->assertUnauthorized();
    }

    public function test_agent_returns_403(): void
    {
        Sanctum::actingAs($this->agent());
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload(null))
            ->assertForbidden();
    }

    public function test_teacher_returns_403(): void
    {
        Sanctum::actingAs($this->teacher());
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload(null))
            ->assertForbidden();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload(null))
            ->assertForbidden();
    }

    // ───── validation ─────

    public function test_validation_requires_teacher_id_key_present(): void
    {
        Sanctum::actingAs($this->admin());
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_id']);
    }

    public function test_validation_rejects_unknown_user(): void
    {
        Sanctum::actingAs($this->admin());
        $specialty = Specialty::factory()->create();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload(9999))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_id']);
    }

    public function test_validation_rejects_user_without_teacher_role(): void
    {
        Sanctum::actingAs($this->admin());
        $specialty = Specialty::factory()->create();
        $student = $this->studentUser();
        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload($student->id))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['teacher_id']);
    }

    // ───── happy paths ─────

    public function test_admin_assigns_a_head_teacher(): void
    {
        Sanctum::actingAs($this->admin());
        $specialty = Specialty::factory()->create(['head_teacher_id' => null]);
        $teacher = $this->teacher();

        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload($teacher->id))
            ->assertOk()
            ->assertJsonPath('data.head_teacher_id', $teacher->id)
            ->assertJsonPath('data.head_teacher.id', $teacher->id);

        $this->assertDatabaseHas('specialties', [
            'id' => $specialty->id,
            'head_teacher_id' => $teacher->id,
        ]);
    }

    public function test_admin_replaces_an_existing_head_teacher(): void
    {
        Sanctum::actingAs($this->admin());
        $oldTeacher = $this->teacher();
        $newTeacher = $this->teacher();
        $specialty = Specialty::factory()->create(['head_teacher_id' => $oldTeacher->id]);

        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload($newTeacher->id))
            ->assertOk()
            ->assertJsonPath('data.head_teacher_id', $newTeacher->id);

        $this->assertDatabaseHas('specialties', ['id' => $specialty->id, 'head_teacher_id' => $newTeacher->id]);
    }

    public function test_admin_clears_head_teacher_with_null(): void
    {
        Sanctum::actingAs($this->admin());
        $teacher = $this->teacher();
        $specialty = Specialty::factory()->create(['head_teacher_id' => $teacher->id]);

        $this->putJson("/api/specialties/{$specialty->id}/head-teacher", $this->payload(null))
            ->assertOk()
            ->assertJsonPath('data.head_teacher_id', null);

        $this->assertDatabaseHas('specialties', ['id' => $specialty->id, 'head_teacher_id' => null]);
    }

    public function test_index_eager_loads_head_teacher(): void
    {
        $teacher = $this->teacher();
        $specialty = Specialty::factory()->create(['head_teacher_id' => $teacher->id]);
        Sanctum::actingAs($this->studentUser());

        $row = collect($this->getJson('/api/specialties')->assertOk()->json('data'))
            ->firstWhere('id', $specialty->id);
        $this->assertNotNull($row);
        $this->assertEquals($teacher->id, $row['head_teacher']['id']);
    }

    public function test_deleting_the_head_teacher_user_clears_the_specialty_field(): void
    {
        $teacher = $this->teacher();
        $specialty = Specialty::factory()->create(['head_teacher_id' => $teacher->id]);
        $teacher->delete();

        $this->assertDatabaseHas('specialties', ['id' => $specialty->id, 'head_teacher_id' => null]);
    }
}
