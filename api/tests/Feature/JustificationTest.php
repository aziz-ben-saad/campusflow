<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\Justification;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JustificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function student(): User { return tap(User::factory()->create())->assignRole('student'); }

    public function test_unauthenticated_index_returns_401(): void
    {
        $this->getJson('/api/justifications')->assertStatus(401);
    }

    public function test_student_cannot_list_justifications(): void
    {
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/justifications')->assertStatus(403);
    }

    public function test_admin_can_list_justifications(): void
    {
        Justification::factory()->count(3)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/justifications')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_agent_can_list_justifications(): void
    {
        Justification::factory()->count(2)->create();
        Sanctum::actingAs($this->agent());

        $this->getJson('/api/justifications')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_status_filter_works_and_pending_first_ordering(): void
    {
        Justification::factory()->create(['status' => 'approved']);
        Justification::factory()->create(['status' => 'rejected']);
        $pending = Justification::factory()->create(['status' => 'pending']);

        Sanctum::actingAs($this->agent());

        $response = $this->getJson('/api/justifications')->assertOk();
        $this->assertSame($pending->id, $response->json('data.0.id'), 'Pending should come first');

        $this->getJson('/api/justifications?status=pending')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'pending');
    }

    public function test_admin_can_approve_a_pending_justification(): void
    {
        $admin = $this->admin();
        $justification = Justification::factory()->create(['status' => 'pending']);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/justifications/{$justification->id}/validate", [
            'status' => 'approved',
            'validation_note' => 'Certificat conforme.',
        ])->assertOk();

        $this->assertSame('approved', $response->json('data.status'));
        $this->assertDatabaseHas('justifications', [
            'id' => $justification->id,
            'status' => 'approved',
            'validated_by' => $admin->id,
        ]);
        $this->assertNotNull(Justification::find($justification->id)->validated_at);
    }

    public function test_agent_can_reject_with_note(): void
    {
        $agent = $this->agent();
        $justification = Justification::factory()->create(['status' => 'pending']);

        Sanctum::actingAs($agent);

        $this->patchJson("/api/justifications/{$justification->id}/validate", [
            'status' => 'rejected',
            'validation_note' => 'Document illisible.',
        ])->assertOk();

        $this->assertDatabaseHas('justifications', [
            'id' => $justification->id,
            'status' => 'rejected',
            'validation_note' => 'Document illisible.',
        ]);
    }

    public function test_cannot_validate_already_validated_justification(): void
    {
        $justification = Justification::factory()->create([
            'status' => 'approved',
            'validated_by' => $this->admin()->id,
            'validated_at' => now(),
        ]);

        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/justifications/{$justification->id}/validate", [
            'status' => 'rejected',
        ])->assertStatus(422)->assertJsonValidationErrors(['status']);
    }

    public function test_validate_rejects_invalid_status_value(): void
    {
        $justification = Justification::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/justifications/{$justification->id}/validate", [
            'status' => 'pending',
        ])->assertStatus(422)->assertJsonValidationErrors(['status']);
    }

    public function test_owning_student_can_download_their_file(): void
    {
        Storage::fake('local');
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        Storage::disk('local')->put('justifications/test.pdf', 'fake-pdf-bytes');

        $justification = Justification::factory()->create([
            'absence_id' => $absence->id,
            'file_path' => 'justifications/test.pdf',
            'original_filename' => 'mon_certif.pdf',
        ]);

        Sanctum::actingAs($student->user);

        $response = $this->get("/api/justifications/{$justification->id}/file");
        $response->assertOk();
        $this->assertStringContainsString('mon_certif.pdf', $response->headers->get('content-disposition'));
    }

    public function test_other_student_cannot_download_someone_elses_file(): void
    {
        Storage::fake('local');
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        $absenceB = Absence::factory()->create(['student_id' => $studentB->id]);
        Storage::disk('local')->put('justifications/b.pdf', 'b');
        $justification = Justification::factory()->create([
            'absence_id' => $absenceB->id,
            'file_path' => 'justifications/b.pdf',
        ]);

        Sanctum::actingAs($studentA->user);

        $this->get("/api/justifications/{$justification->id}/file")->assertStatus(403);
    }

    public function test_staff_can_download_any_file(): void
    {
        Storage::fake('local');
        $student = Student::factory()->create();
        $absence = Absence::factory()->create(['student_id' => $student->id]);
        Storage::disk('local')->put('justifications/x.pdf', 'x');
        $justification = Justification::factory()->create([
            'absence_id' => $absence->id,
            'file_path' => 'justifications/x.pdf',
        ]);

        Sanctum::actingAs($this->agent());

        $this->get("/api/justifications/{$justification->id}/file")->assertOk();
    }

    public function test_download_returns_404_when_no_file_attached(): void
    {
        Storage::fake('local');
        $justification = Justification::factory()->create(['file_path' => null]);

        Sanctum::actingAs($this->admin());

        $this->get("/api/justifications/{$justification->id}/file")->assertStatus(404);
    }

    // ===== BULK VALIDATE =====

    public function test_bulk_validate_requires_admin_or_agent(): void
    {
        Sanctum::actingAs($this->student());
        $this->postJson('/api/justifications/bulk-validate', [
            'ids' => [1, 2],
            'status' => 'approved',
        ])->assertForbidden();
    }

    public function test_bulk_validate_approves_only_pending_rows(): void
    {
        $admin = $this->admin();
        $j1 = Justification::factory()->create(['status' => 'pending']);
        $j2 = Justification::factory()->create(['status' => 'pending']);
        $j3 = Justification::factory()->create(['status' => 'approved']); // already resolved

        Sanctum::actingAs($admin);

        $this->postJson('/api/justifications/bulk-validate', [
            'ids' => [$j1->id, $j2->id, $j3->id],
            'status' => 'approved',
            'validation_note' => 'OK en masse',
        ])
            ->assertOk()
            ->assertJsonPath('data.processed', 2)
            ->assertJsonPath('data.skipped', 1);

        $this->assertSame('approved', $j1->fresh()->status);
        $this->assertSame('approved', $j2->fresh()->status);
        $this->assertSame($admin->id, $j1->fresh()->validated_by);
        $this->assertSame('OK en masse', $j1->fresh()->validation_note);
        // j3 must NOT be overwritten.
        $this->assertSame('approved', $j3->fresh()->status);
        $this->assertNotSame('OK en masse', $j3->fresh()->validation_note);
    }

    public function test_bulk_validate_rejects_with_note(): void
    {
        $j1 = Justification::factory()->create(['status' => 'pending']);
        $j2 = Justification::factory()->create(['status' => 'pending']);

        Sanctum::actingAs($this->agent());

        $this->postJson('/api/justifications/bulk-validate', [
            'ids' => [$j1->id, $j2->id],
            'status' => 'rejected',
            'validation_note' => 'Pièce illisible',
        ])->assertOk()->assertJsonPath('data.processed', 2);

        $this->assertSame('rejected', $j1->fresh()->status);
        $this->assertSame('Pièce illisible', $j1->fresh()->validation_note);
    }

    public function test_bulk_validate_validates_input(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/justifications/bulk-validate', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['ids', 'status']);

        $this->postJson('/api/justifications/bulk-validate', [
            'ids' => [99999],
            'status' => 'approved',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['ids.0']);

        $this->postJson('/api/justifications/bulk-validate', [
            'ids' => [1],
            'status' => 'whatever',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }
}
