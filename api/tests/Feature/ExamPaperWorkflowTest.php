<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\Subject;
use App\Models\User;
use App\Notifications\ExamPaperUploadedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Covers the exam-paper printing workflow — teacher uploads PDF, admin
 * downloads + prints + flags.
 */
class ExamPaperWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('local');
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }
    private function student(): User { return tap(User::factory()->create())->assignRole('student'); }

    private function pdf(string $name = 'sujet.pdf'): UploadedFile
    {
        return UploadedFile::fake()->create($name, 200, 'application/pdf');
    }

    // ───── upload ─────

    public function test_teacher_can_upload_an_exam_paper_pdf_for_their_own_examen(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $resp = $this->postJson("/api/assignments/{$assignment->id}/exam-paper", [
            'file' => $this->pdf(),
        ])->assertOk()->json();

        $this->assertTrue($resp['data']['has_exam_paper']);
        $this->assertSame('sujet.pdf', $resp['data']['exam_paper_original_filename']);
        $this->assertNotNull($resp['data']['exam_paper_uploaded_at']);
        $this->assertNull($resp['data']['exam_paper_printed_at']);

        Storage::disk('local')->assertExists($assignment->fresh()->exam_paper_path);
    }

    public function test_teacher_can_also_upload_for_a_devoir(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'devoir',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
            ->assertOk();
    }

    public function test_upload_is_blocked_for_controle_and_tp(): void
    {
        $teacher = $this->teacher();

        foreach (['controle', 'tp'] as $type) {
            $assignment = Assignment::factory()->create([
                'teacher_id' => $teacher->id,
                'type' => $type,
            ]);

            Sanctum::actingAs($teacher);
            $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
                ->assertStatus(422)
                ->assertJsonValidationErrors(['type']);
        }
    }

    public function test_non_pdf_file_is_rejected(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $word = UploadedFile::fake()->create('sujet.docx', 200, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $word])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['file']);
    }

    public function test_upload_notifies_admins_skipping_the_actor(): void
    {
        $teacher = $this->teacher();
        $admin1 = $this->admin();
        $admin2 = $this->admin();

        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
            ->assertOk();

        Notification::assertSentTo($admin1, ExamPaperUploadedNotification::class);
        Notification::assertSentTo($admin2, ExamPaperUploadedNotification::class);
    }

    public function test_admin_uploading_does_not_notify_themselves(): void
    {
        $admin = $this->admin();
        $teacher = $this->teacher();

        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($admin);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
            ->assertOk();

        Notification::assertNotSentTo($admin, ExamPaperUploadedNotification::class);
    }

    public function test_teacher_cannot_upload_for_someone_elses_assignment(): void
    {
        $teacher = $this->teacher();
        $otherTeacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $otherTeacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
            ->assertForbidden();
    }

    public function test_student_and_agent_cannot_upload(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($this->student());
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
            ->assertForbidden();

        Sanctum::actingAs($this->agent());
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])
            ->assertForbidden();
    }

    public function test_re_uploading_replaces_the_prior_file_and_clears_printed_flag(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf('v1.pdf')]);
        $first = $assignment->fresh()->exam_paper_path;
        $assignment->update(['exam_paper_printed_at' => now()]);

        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf('v2.pdf')])
            ->assertOk()
            ->assertJsonPath('data.exam_paper_original_filename', 'v2.pdf');

        Storage::disk('local')->assertMissing($first);
        $this->assertNull($assignment->fresh()->exam_paper_printed_at);
    }

    // ───── download ─────

    public function test_admin_can_download_the_exam_paper(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf('paper.pdf')])
            ->assertOk();

        Sanctum::actingAs($this->admin());
        $this->get("/api/assignments/{$assignment->id}/exam-paper/file")
            ->assertOk()
            ->assertHeader('content-disposition');
    }

    public function test_uploading_teacher_can_download_their_own_paper(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()]);

        $this->get("/api/assignments/{$assignment->id}/exam-paper/file")->assertOk();
    }

    public function test_other_teacher_cannot_download(): void
    {
        $teacher = $this->teacher();
        $otherTeacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()]);

        Sanctum::actingAs($otherTeacher);
        $this->get("/api/assignments/{$assignment->id}/exam-paper/file")->assertForbidden();
    }

    public function test_agent_and_student_cannot_download(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()]);

        // Agent and student can't even see the route — route middleware blocks them.
        Sanctum::actingAs($this->agent());
        $this->getJson("/api/assignments/{$assignment->id}/exam-paper/file")->assertForbidden();

        Sanctum::actingAs($this->student());
        $this->getJson("/api/assignments/{$assignment->id}/exam-paper/file")->assertForbidden();
    }

    public function test_download_returns_404_when_no_paper_uploaded(): void
    {
        $assignment = Assignment::factory()->create(['type' => 'examen']);
        Sanctum::actingAs($this->admin());
        $this->getJson("/api/assignments/{$assignment->id}/exam-paper/file")->assertNotFound();
    }

    // ───── mark printed ─────

    public function test_admin_can_mark_paper_as_printed(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()])->assertOk();

        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper/printed")
            ->assertOk()
            ->assertJsonPath('data.exam_paper_printed_at', fn ($v) => $v !== null);
    }

    public function test_teacher_cannot_mark_printed(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);
        $assignment->update([
            'exam_paper_path' => 'fake', 'exam_paper_uploaded_at' => now(),
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper/printed")->assertForbidden();
    }

    public function test_mark_printed_fails_with_422_when_no_paper(): void
    {
        $assignment = Assignment::factory()->create(['type' => 'examen']);
        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper/printed")->assertStatus(422);
    }

    // ───── destroy ─────

    public function test_uploading_teacher_can_remove_their_paper_before_print(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()]);

        $this->deleteJson("/api/assignments/{$assignment->id}/exam-paper")->assertNoContent();

        $fresh = $assignment->fresh();
        $this->assertNull($fresh->exam_paper_path);
        $this->assertNull($fresh->exam_paper_uploaded_at);
    }

    public function test_teacher_cannot_remove_after_admin_marked_printed(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()]);

        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper/printed")->assertOk();

        Sanctum::actingAs($teacher);
        $this->deleteJson("/api/assignments/{$assignment->id}/exam-paper")->assertStatus(422);
    }

    public function test_admin_can_remove_even_after_printed(): void
    {
        $teacher = $this->teacher();
        $assignment = Assignment::factory()->create([
            'teacher_id' => $teacher->id,
            'type' => 'examen',
        ]);

        Sanctum::actingAs($teacher);
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper", ['file' => $this->pdf()]);

        Sanctum::actingAs($this->admin());
        $this->postJson("/api/assignments/{$assignment->id}/exam-paper/printed")->assertOk();
        $this->deleteJson("/api/assignments/{$assignment->id}/exam-paper")->assertNoContent();
    }

    // ───── inbox filter ─────

    public function test_admin_inbox_filter_pending_returns_only_uploaded_not_yet_printed(): void
    {
        $teacher = $this->teacher();

        // pending: uploaded but not printed.
        $pending = Assignment::factory()->create(['teacher_id' => $teacher->id, 'type' => 'examen']);
        $pending->update(['exam_paper_path' => 'p1', 'exam_paper_uploaded_at' => now()]);

        // printed: uploaded AND printed.
        $printed = Assignment::factory()->create(['teacher_id' => $teacher->id, 'type' => 'examen']);
        $printed->update([
            'exam_paper_path' => 'p2',
            'exam_paper_uploaded_at' => now(),
            'exam_paper_printed_at' => now(),
        ]);

        // not uploaded yet.
        Assignment::factory()->count(2)->create(['teacher_id' => $teacher->id, 'type' => 'examen']);

        Sanctum::actingAs($this->admin());
        $resp = $this->getJson('/api/assignments?exam_paper=pending')->assertOk()->json();
        $this->assertCount(1, $resp['data']);
        $this->assertSame($pending->id, $resp['data'][0]['id']);
    }
}
