<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\Justification;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyJustificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    public function test_unauthenticated_returns_401(): void
    {
        $absence = Absence::factory()->create();
        $this->postJson("/api/me/absences/{$absence->id}/justification", [
            'reason' => 'Maladie',
        ])->assertStatus(401);
    }

    public function test_student_can_upload_justification_for_own_absence(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id, 'status' => 'absent']);

        Sanctum::actingAs($student->user);

        $file = UploadedFile::fake()->create('certificat.pdf', 200, 'application/pdf');

        $this->postJson("/api/me/absences/{$absence->id}/justification", [
            'reason' => 'Certificat médical pour grippe.',
            'file' => $file,
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.absence_id', $absence->id)
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.has_file', true)
            ->assertJsonPath('data.original_filename', 'certificat.pdf');

        $this->assertDatabaseHas('justifications', [
            'absence_id' => $absence->id,
            'status' => 'pending',
            'original_filename' => 'certificat.pdf',
        ]);
        $stored = Justification::where('absence_id', $absence->id)->first();
        Storage::disk('local')->assertExists($stored->file_path);
    }

    public function test_student_cannot_upload_justification_for_another_students_absence(): void
    {
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        $absenceB = Absence::factory()->create(['student_id' => $studentB->id]);

        Sanctum::actingAs($studentA->user);

        $this->postJson("/api/me/absences/{$absenceB->id}/justification", [
            'reason' => 'Tentative de contournement',
            'file' => UploadedFile::fake()->create('foo.pdf', 100, 'application/pdf'),
        ])->assertStatus(403);
    }

    public function test_admin_without_student_row_cannot_upload(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        $absence = Absence::factory()->create();

        Sanctum::actingAs($admin);

        $this->postJson("/api/me/absences/{$absence->id}/justification", [
            'reason' => 'Test',
            'file' => UploadedFile::fake()->create('x.pdf', 100, 'application/pdf'),
        ])->assertStatus(403);
    }

    public function test_validation_requires_reason_and_file(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);

        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/absences/{$absence->id}/justification", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reason', 'file']);
    }

    public function test_validation_rejects_unsupported_file_type(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);

        Sanctum::actingAs($student->user);

        $file = UploadedFile::fake()->create('virus.exe', 100, 'application/octet-stream');
        $this->postJson("/api/me/absences/{$absence->id}/justification", [
            'reason' => 'Test extension',
            'file' => $file,
        ])->assertStatus(422)->assertJsonValidationErrors(['file']);
    }

    public function test_cannot_create_two_justifications_on_same_absence(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        Justification::factory()->create(['absence_id' => $absence->id]);

        Sanctum::actingAs($student->user);

        $this->postJson("/api/me/absences/{$absence->id}/justification", [
            'reason' => 'Deuxième tentative',
            'file' => UploadedFile::fake()->create('foo.pdf', 100, 'application/pdf'),
        ])->assertStatus(422)->assertJsonValidationErrors(['absence']);
    }

    public function test_deleting_absence_cascades_to_justification(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        $justification = Justification::factory()->create(['absence_id' => $absence->id]);

        $this->assertDatabaseHas('justifications', ['id' => $justification->id]);
        $absence->delete();
        $this->assertDatabaseMissing('justifications', ['id' => $justification->id]);
    }

    public function test_student_can_delete_their_own_rejected_justification(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('justifications/test/file.pdf', 'fake-pdf');

        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        $justification = Justification::factory()->create([
            'absence_id' => $absence->id,
            'status' => 'rejected',
            'file_path' => 'justifications/test/file.pdf',
        ]);

        Sanctum::actingAs($student->user);

        $this->deleteJson("/api/me/justifications/{$justification->id}")->assertNoContent();

        $this->assertDatabaseMissing('justifications', ['id' => $justification->id]);
        // File should also be wiped from storage.
        Storage::disk('local')->assertMissing('justifications/test/file.pdf');
    }

    public function test_student_cannot_delete_a_pending_justification(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        $j = Justification::factory()->create(['absence_id' => $absence->id, 'status' => 'pending']);

        Sanctum::actingAs($student->user);

        $this->deleteJson("/api/me/justifications/{$j->id}")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['justification']);

        $this->assertDatabaseHas('justifications', ['id' => $j->id]);
    }

    public function test_student_cannot_delete_an_approved_justification(): void
    {
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        $j = Justification::factory()->create(['absence_id' => $absence->id, 'status' => 'approved']);

        Sanctum::actingAs($student->user);

        $this->deleteJson("/api/me/justifications/{$j->id}")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['justification']);
    }

    public function test_student_cannot_delete_another_students_justification(): void
    {
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        $absenceB = Absence::factory()->create(['student_id' => $studentB->id]);
        $j = Justification::factory()->create(['absence_id' => $absenceB->id, 'status' => 'rejected']);

        Sanctum::actingAs($studentA->user);

        $this->deleteJson("/api/me/justifications/{$j->id}")->assertStatus(403);
        $this->assertDatabaseHas('justifications', ['id' => $j->id]);
    }

    public function test_admin_without_student_row_cannot_delete_justification(): void
    {
        $admin = tap(User::factory()->create())->assignRole('admin');
        $absence = Absence::factory()->create();
        $j = Justification::factory()->create(['absence_id' => $absence->id, 'status' => 'rejected']);

        Sanctum::actingAs($admin);

        $this->deleteJson("/api/me/justifications/{$j->id}")->assertStatus(403);
    }

    public function test_re_upload_after_delete_succeeds(): void
    {
        Storage::fake('local');
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        $rejected = Justification::factory()->create(['absence_id' => $absence->id, 'status' => 'rejected']);

        Sanctum::actingAs($student->user);

        // 1. Delete the rejected one.
        $this->deleteJson("/api/me/justifications/{$rejected->id}")->assertNoContent();

        // 2. Upload a fresh one — would have failed with 422 unique-1:1 if the rejected row was still there.
        $this->postJson("/api/me/absences/{$absence->id}/justification", [
            'reason' => 'Nouveau certificat médical, plus lisible.',
            'file' => UploadedFile::fake()->create('cert-v2.pdf', 100, 'application/pdf'),
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'pending');
    }
}
