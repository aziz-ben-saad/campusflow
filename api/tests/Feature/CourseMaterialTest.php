<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseMaterial;
use App\Models\CourseModuleDocument;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseMaterialTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    private function payload(array $overrides = []): array
    {
        $subject = Subject::factory()->create();
        $group = ClassGroup::factory()->create();

        $base = [
            'subject_id' => $subject->id,
            'class_group_id' => $group->id,
            'title' => 'Chapitre 1 — Introduction',
            'description' => 'Slides du premier cours.',
            'period' => 'Semestre 2',
            'files' => [UploadedFile::fake()->create('chapitre1.pdf', 200, 'application/pdf')],
        ];

        return array_merge($base, $overrides);
    }

    // ===== STORE =====

    public function test_unauthenticated_cannot_upload(): void
    {
        $this->postJson('/api/course-materials', [])->assertUnauthorized();
    }

    public function test_student_cannot_upload(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->postJson('/api/course-materials', $this->payload())->assertForbidden();
    }

    public function test_teacher_can_upload_a_module_with_one_pdf(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);
        $payload = $this->payload();

        $response = $this->postJson('/api/course-materials', $payload)
            ->assertCreated()
            ->assertJsonPath('data.title', $payload['title'])
            ->assertJsonPath('data.period', 'Semestre 2')
            ->assertJsonPath('data.teacher_id', $teacher->id)
            ->assertJsonCount(1, 'data.documents');

        $this->assertSame('chapitre1.pdf', $response->json('data.documents.0.original_filename'));

        $doc = CourseModuleDocument::query()->latest('id')->first();
        Storage::disk('local')->assertExists($doc->file_path);
    }

    public function test_teacher_can_upload_a_module_with_multiple_files(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);
        $payload = $this->payload([
            'files' => [
                UploadedFile::fake()->create('chap1.pdf', 100, 'application/pdf'),
                UploadedFile::fake()->create('exos.pdf', 80, 'application/pdf'),
                UploadedFile::fake()->create('correction.pdf', 50, 'application/pdf'),
            ],
        ]);

        $this->postJson('/api/course-materials', $payload)
            ->assertCreated()
            ->assertJsonCount(3, 'data.documents');

        $this->assertSame(3, CourseModuleDocument::query()->count());
    }

    public function test_validation_rejects_missing_fields(): void
    {
        Sanctum::actingAs($this->teacher());
        $this->postJson('/api/course-materials', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['subject_id', 'class_group_id', 'title', 'files']);
    }

    public function test_validation_rejects_unsupported_mime(): void
    {
        Sanctum::actingAs($this->teacher());
        $payload = $this->payload([
            'files' => [UploadedFile::fake()->create('virus.exe', 50, 'application/x-msdownload')],
        ]);
        $this->postJson('/api/course-materials', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['files.0']);
    }

    public function test_validation_rejects_oversize_file(): void
    {
        Sanctum::actingAs($this->teacher());
        $payload = $this->payload([
            'files' => [UploadedFile::fake()->create('big.pdf', 30_000, 'application/pdf')],
        ]);
        $this->postJson('/api/course-materials', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['files.0']);
    }

    // ===== INDEX =====

    public function test_teacher_only_sees_their_own_modules(): void
    {
        $teacher = $this->teacher();
        $colleague = $this->teacher();
        CourseMaterial::factory()->count(2)->create(['teacher_id' => $teacher->id]);
        CourseMaterial::factory()->count(3)->create(['teacher_id' => $colleague->id]);
        Sanctum::actingAs($teacher);

        $this->getJson('/api/course-materials')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_admin_sees_all_modules(): void
    {
        CourseMaterial::factory()->count(5)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/course-materials')
            ->assertOk()
            ->assertJsonCount(5, 'data');
    }

    public function test_index_includes_documents_count(): void
    {
        $teacher = $this->teacher();
        $material = CourseMaterial::factory()->create(['teacher_id' => $teacher->id]);
        CourseModuleDocument::factory()->count(3)->create(['course_material_id' => $material->id]);
        Sanctum::actingAs($teacher);

        $this->getJson('/api/course-materials')
            ->assertOk()
            ->assertJsonPath('data.0.documents_count', 3);
    }

    // ===== STUDENT VIEW =====

    public function test_student_sees_modules_for_their_enrolled_groups_only(): void
    {
        $studentUser = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        $myGroup = ClassGroup::factory()->create();
        $otherGroup = ClassGroup::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $myGroup->id]);

        CourseMaterial::factory()->count(3)->create(['class_group_id' => $myGroup->id]);
        CourseMaterial::factory()->count(2)->create(['class_group_id' => $otherGroup->id]);

        Sanctum::actingAs($studentUser);

        $this->getJson('/api/me/course-materials')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    // ===== SHOW (detail) =====

    public function test_uploading_teacher_can_view_module_detail_with_documents(): void
    {
        $teacher = $this->teacher();
        $material = CourseMaterial::factory()->create(['teacher_id' => $teacher->id]);
        CourseModuleDocument::factory()->count(2)->create(['course_material_id' => $material->id]);
        Sanctum::actingAs($teacher);

        $this->getJson("/api/course-materials/{$material->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $material->id)
            ->assertJsonCount(2, 'data.documents');
    }

    public function test_other_teacher_cannot_view_a_colleagues_module_detail(): void
    {
        $material = CourseMaterial::factory()->create();
        Sanctum::actingAs($this->teacher()); // a different teacher
        $this->getJson("/api/course-materials/{$material->id}")->assertForbidden();
    }

    public function test_enrolled_student_can_view_module_detail(): void
    {
        $studentUser = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        $material = CourseMaterial::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $material->class_group_id]);

        Sanctum::actingAs($studentUser);
        $this->getJson("/api/course-materials/{$material->id}")->assertOk();
    }

    public function test_non_enrolled_student_cannot_view_module_detail(): void
    {
        $studentUser = $this->studentUser();
        Student::factory()->create(['user_id' => $studentUser->id]);
        $material = CourseMaterial::factory()->create();

        Sanctum::actingAs($studentUser);
        $this->getJson("/api/course-materials/{$material->id}")->assertForbidden();
    }

    // ===== DOWNLOAD per document =====

    public function test_uploading_teacher_can_download_their_own_document(): void
    {
        $teacher = $this->teacher();
        [$material, $doc] = $this->materialWithDocument(['teacher_id' => $teacher->id]);
        Sanctum::actingAs($teacher);

        $this->get("/api/course-materials/{$material->id}/documents/{$doc->id}/file")->assertOk();
    }

    public function test_other_teacher_cannot_download_a_document(): void
    {
        [$material, $doc] = $this->materialWithDocument();
        Sanctum::actingAs($this->teacher()); // different teacher

        $this->get("/api/course-materials/{$material->id}/documents/{$doc->id}/file")->assertForbidden();
    }

    public function test_enrolled_student_can_download_a_document(): void
    {
        $studentUser = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        [$material, $doc] = $this->materialWithDocument();
        Enrollment::factory()->for($student)->create(['class_group_id' => $material->class_group_id]);

        Sanctum::actingAs($studentUser);
        $this->get("/api/course-materials/{$material->id}/documents/{$doc->id}/file")->assertOk();
    }

    public function test_document_belonging_to_another_module_returns_404(): void
    {
        $teacher = $this->teacher();
        [$material1] = $this->materialWithDocument(['teacher_id' => $teacher->id]);
        [, $doc2] = $this->materialWithDocument(['teacher_id' => $teacher->id]);
        Sanctum::actingAs($teacher);

        // doc2 belongs to material2, not material1 → 404.
        $this->get("/api/course-materials/{$material1->id}/documents/{$doc2->id}/file")
            ->assertNotFound();
    }

    // ===== DESTROY =====

    public function test_teacher_can_delete_their_own_module_and_files(): void
    {
        $teacher = $this->teacher();
        [$material, $doc] = $this->materialWithDocument(['teacher_id' => $teacher->id]);
        Sanctum::actingAs($teacher);

        $this->deleteJson("/api/course-materials/{$material->id}")->assertNoContent();

        $this->assertDatabaseMissing('course_materials', ['id' => $material->id]);
        $this->assertDatabaseMissing('course_module_documents', ['id' => $doc->id]);
        Storage::disk('local')->assertMissing($doc->file_path);
    }

    public function test_teacher_cannot_delete_a_colleagues_module(): void
    {
        [$material] = $this->materialWithDocument();
        Sanctum::actingAs($this->teacher());

        $this->deleteJson("/api/course-materials/{$material->id}")->assertForbidden();
    }

    /**
     * @return array{0: CourseMaterial, 1: CourseModuleDocument}
     */
    private function materialWithDocument(array $materialOverrides = []): array
    {
        $material = CourseMaterial::factory()->create($materialOverrides);
        $path = 'course_materials/'.uniqid().'.pdf';
        Storage::disk('local')->put($path, 'pdf-bytes');
        $doc = CourseModuleDocument::factory()->create([
            'course_material_id' => $material->id,
            'file_path' => $path,
            'mime_type' => 'application/pdf',
            'original_filename' => 'doc.pdf',
        ]);

        return [$material, $doc];
    }
}
