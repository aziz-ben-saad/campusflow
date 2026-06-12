<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentCsvTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    // ===== EXPORT =====

    public function test_export_requires_admin_or_agent(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->getJson('/api/students/export')->assertForbidden();
    }

    public function test_export_returns_csv_with_header(): void
    {
        Student::factory()->create(['student_number' => 'ETU-001', 'cin' => '12345678']);
        Sanctum::actingAs($this->admin());

        $response = $this->get('/api/students/export');
        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');

        $body = $response->streamedContent();
        $this->assertStringContainsString('Numéro étudiant', $body);
        $this->assertStringContainsString('ETU-001', $body);
        $this->assertStringContainsString('12345678', $body);
    }

    public function test_export_filters_by_class_group(): void
    {
        $group = ClassGroup::factory()->create();
        $inGroup = Student::factory()->create(['student_number' => 'IN-001']);
        Enrollment::factory()->for($inGroup)->create(['class_group_id' => $group->id]);
        Student::factory()->create(['student_number' => 'OUT-001']);

        Sanctum::actingAs($this->admin());
        $body = $this->get("/api/students/export?class_group_id={$group->id}")
            ->streamedContent();

        $this->assertStringContainsString('IN-001', $body);
        $this->assertStringNotContainsString('OUT-001', $body);
    }

    // ===== IMPORT =====

    public function test_import_requires_admin_or_agent(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->postJson('/api/students/import')->assertForbidden();
    }

    public function test_import_creates_students_from_csv(): void
    {
        $csv = "name,email,password,student_number,cin,gender,birth_date,birth_place,address,phone\n";
        $csv .= "Aymen Test,aymen.test@etu.test,secret123,ETU-90001,11111111,M,2005-01-01,Tunis,Rue X,+216 0\n";
        $csv .= "Lina Test,lina.test@etu.test,secret123,ETU-90002,22222222,F,2005-06-15,Sfax,Rue Y,+216 1\n";
        $file = UploadedFile::fake()->createWithContent('students.csv', $csv);

        Sanctum::actingAs($this->admin());

        $this->post('/api/students/import', ['file' => $file])
            ->assertOk()
            ->assertJsonPath('data.imported', 2)
            ->assertJsonPath('data.skipped', 0);

        $this->assertDatabaseHas('users', ['email' => 'aymen.test@etu.test']);
        $this->assertDatabaseHas('students', ['student_number' => 'ETU-90001']);
    }

    public function test_import_skips_duplicates_and_reports_errors(): void
    {
        User::factory()->create(['email' => 'taken@etu.test']);

        $csv = "name,email,password,student_number\n";
        $csv .= "Dup,taken@etu.test,secret123,ETU-DUP\n";
        $csv .= "Ok,fresh@etu.test,secret123,ETU-OK\n";
        $file = UploadedFile::fake()->createWithContent('students.csv', $csv);

        Sanctum::actingAs($this->admin());

        $this->post('/api/students/import', ['file' => $file])
            ->assertOk()
            ->assertJsonPath('data.imported', 1)
            ->assertJsonPath('data.skipped', 1);

        $this->assertDatabaseHas('students', ['student_number' => 'ETU-OK']);
        $this->assertDatabaseMissing('students', ['student_number' => 'ETU-DUP']);
    }

    public function test_import_rejects_csv_without_required_header(): void
    {
        $csv = "name,email\nA,b\n"; // missing password + student_number
        $file = UploadedFile::fake()->createWithContent('students.csv', $csv);

        Sanctum::actingAs($this->admin());

        $this->post('/api/students/import', ['file' => $file])->assertStatus(422);
    }
}
