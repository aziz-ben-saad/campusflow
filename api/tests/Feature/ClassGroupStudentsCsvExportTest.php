<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClassGroupStudentsCsvExportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    public function test_unauthenticated_returns_401(): void
    {
        $cg = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$cg->id}/students/export.csv")->assertUnauthorized();
    }

    public function test_student_returns_403(): void
    {
        Sanctum::actingAs($this->studentUser());
        $cg = ClassGroup::factory()->create();
        $this->getJson("/api/class-groups/{$cg->id}/students/export.csv")->assertForbidden();
    }

    public function test_admin_downloads_csv_with_header_and_rows(): void
    {
        Sanctum::actingAs($this->admin());
        $cg = ClassGroup::factory()->create(['name' => 'L1-INFO-A']);

        $userA = User::factory()->create(['name' => 'Alpha One', 'email' => 'alpha@x']);
        $studentA = Student::factory()->create(['user_id' => $userA->id, 'student_number' => 'S001']);
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $cg->id]);

        $response = $this->get("/api/class-groups/{$cg->id}/students/export.csv");

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
        $response->assertHeader('Content-Disposition');

        $body = $response->streamedContent();
        $this->assertStringContainsString('student_number', $body);
        $this->assertStringContainsString('S001', $body);
        $this->assertStringContainsString('Alpha One', $body);
        $this->assertStringContainsString('alpha@x', $body);
    }

    public function test_agent_can_export(): void
    {
        Sanctum::actingAs($this->agent());
        $cg = ClassGroup::factory()->create();
        $this->get("/api/class-groups/{$cg->id}/students/export.csv")->assertOk();
    }
}
