<?php

namespace Tests\Feature;

use App\Models\CertificateRequest;
use App\Models\Student;
use App\Models\User;
use App\Notifications\CertificateRequestProcessedNotification;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CertificateRequestTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Notification::fake();
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function agent(): User { return tap(User::factory()->create())->assignRole('agent'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }

    /** @return array{0: User, 1: Student} */
    private function studentWithRecord(): array
    {
        $u = User::factory()->create();
        $u->assignRole('student');
        $s = Student::factory()->create(['user_id' => $u->id]);
        return [$u, $s];
    }

    // ───── student-side: GET/POST /me/certificate-requests ─────

    public function test_unauthenticated_cannot_list_or_submit_certificate_requests(): void
    {
        $this->getJson('/api/me/certificate-requests')->assertUnauthorized();
        $this->postJson('/api/me/certificate-requests', ['type' => 'attestation_presence'])
            ->assertUnauthorized();
    }

    public function test_user_with_no_student_record_gets_404(): void
    {
        $u = User::factory()->create();
        $u->assignRole('teacher');
        Sanctum::actingAs($u);

        $this->getJson('/api/me/certificate-requests')->assertNotFound();
        $this->postJson('/api/me/certificate-requests', ['type' => 'attestation_presence'])
            ->assertNotFound();
    }

    public function test_student_can_list_only_their_own_requests(): void
    {
        [$userA, $studentA] = $this->studentWithRecord();
        [, $studentB] = $this->studentWithRecord();

        CertificateRequest::factory()->create(['student_id' => $studentA->id, 'type' => 'attestation_presence']);
        CertificateRequest::factory()->create(['student_id' => $studentA->id, 'type' => 'releve_notes']);
        CertificateRequest::factory()->create(['student_id' => $studentB->id, 'type' => 'attestation_presence']);

        Sanctum::actingAs($userA);

        $resp = $this->getJson('/api/me/certificate-requests')->assertOk()->json();
        $this->assertCount(2, $resp['data']);
        foreach ($resp['data'] as $row) {
            $this->assertSame($studentA->id, $row['student_id']);
        }
    }

    public function test_student_can_submit_a_certificate_request(): void
    {
        [$user, $student] = $this->studentWithRecord();
        Sanctum::actingAs($user);

        $resp = $this->postJson('/api/me/certificate-requests', [
            'type' => 'attestation_presence',
            'reason' => 'Pour ma demande de visa.',
        ])->assertCreated()->json();

        $this->assertSame('attestation_presence', $resp['data']['type']);
        $this->assertSame('pending', $resp['data']['status']);
        $this->assertSame($student->id, $resp['data']['student_id']);
        $this->assertDatabaseHas('certificate_requests', [
            'student_id' => $student->id,
            'type' => 'attestation_presence',
            'status' => 'pending',
        ]);
    }

    public function test_unknown_type_is_rejected_with_422(): void
    {
        [$user] = $this->studentWithRecord();
        Sanctum::actingAs($user);

        $this->postJson('/api/me/certificate-requests', ['type' => 'fake_type'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['type']);
    }

    public function test_missing_type_is_rejected_with_422(): void
    {
        [$user] = $this->studentWithRecord();
        Sanctum::actingAs($user);

        $this->postJson('/api/me/certificate-requests', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['type']);
    }

    // ───── staff-side: GET / PATCH /certificate-requests ─────

    public function test_unauthenticated_cannot_list_inbox(): void
    {
        $this->getJson('/api/certificate-requests')->assertUnauthorized();
    }

    public function test_student_cannot_list_inbox(): void
    {
        [$user] = $this->studentWithRecord();
        Sanctum::actingAs($user);

        $this->getJson('/api/certificate-requests')->assertForbidden();
    }

    public function test_teacher_cannot_list_inbox(): void
    {
        Sanctum::actingAs($this->teacher());
        $this->getJson('/api/certificate-requests')->assertForbidden();
    }

    public function test_admin_and_agent_can_list_inbox(): void
    {
        [, $student] = $this->studentWithRecord();
        CertificateRequest::factory()->count(3)->create(['student_id' => $student->id]);

        Sanctum::actingAs($this->admin());
        $this->getJson('/api/certificate-requests')->assertOk()->assertJsonCount(3, 'data');

        Sanctum::actingAs($this->agent());
        $this->getJson('/api/certificate-requests')->assertOk()->assertJsonCount(3, 'data');
    }

    public function test_inbox_filters_by_status(): void
    {
        [, $student] = $this->studentWithRecord();
        CertificateRequest::factory()->create(['student_id' => $student->id, 'status' => 'pending']);
        CertificateRequest::factory()->create(['student_id' => $student->id, 'status' => 'pending']);
        CertificateRequest::factory()->create(['student_id' => $student->id, 'status' => 'rejected']);

        Sanctum::actingAs($this->agent());
        $this->getJson('/api/certificate-requests?status=pending')
            ->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/certificate-requests?status=rejected')
            ->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_inbox_orders_pending_first_then_ready_then_others(): void
    {
        [, $student] = $this->studentWithRecord();
        $rejected = CertificateRequest::factory()->create(['student_id' => $student->id, 'status' => 'rejected']);
        $pending = CertificateRequest::factory()->create(['student_id' => $student->id, 'status' => 'pending']);
        $ready = CertificateRequest::factory()->create(['student_id' => $student->id, 'status' => 'ready']);

        Sanctum::actingAs($this->agent());
        $resp = $this->getJson('/api/certificate-requests')->assertOk()->json();
        $ids = array_column($resp['data'], 'id');

        $this->assertSame($pending->id, $ids[0]);
        $this->assertSame($ready->id, $ids[1]);
        $this->assertSame($rejected->id, $ids[2]);
    }

    public function test_agent_can_approve_a_pending_request_and_student_is_notified(): void
    {
        [$studentUser, $student] = $this->studentWithRecord();
        $req = CertificateRequest::factory()->create([
            'student_id' => $student->id,
            'type' => 'attestation_presence',
            'status' => 'pending',
        ]);

        $agent = $this->agent();
        Sanctum::actingAs($agent);

        $this->patchJson("/api/certificate-requests/{$req->id}/process", [
            'status' => 'ready',
            'agent_note' => 'À récupérer au bureau de la scolarité.',
        ])->assertOk()
            ->assertJsonPath('data.status', 'ready')
            ->assertJsonPath('data.agent_note', 'À récupérer au bureau de la scolarité.')
            ->assertJsonPath('data.processed_by', $agent->id);

        Notification::assertSentTo($studentUser, CertificateRequestProcessedNotification::class);
    }

    public function test_agent_can_reject_a_pending_request_and_student_is_notified(): void
    {
        [$studentUser, $student] = $this->studentWithRecord();
        $req = CertificateRequest::factory()->create([
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->agent());
        $this->patchJson("/api/certificate-requests/{$req->id}/process", [
            'status' => 'rejected',
            'agent_note' => 'Étudiant non inscrit cette année.',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');

        Notification::assertSentTo($studentUser, CertificateRequestProcessedNotification::class);
    }

    public function test_already_closed_request_cannot_be_reprocessed(): void
    {
        [, $student] = $this->studentWithRecord();
        $req = CertificateRequest::factory()->create([
            'student_id' => $student->id,
            'status' => 'rejected',
        ]);

        Sanctum::actingAs($this->agent());
        $this->patchJson("/api/certificate-requests/{$req->id}/process", [
            'status' => 'ready',
        ])->assertStatus(422);
    }

    public function test_student_cannot_process_their_own_request(): void
    {
        [$studentUser, $student] = $this->studentWithRecord();
        $req = CertificateRequest::factory()->create([
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($studentUser);
        $this->patchJson("/api/certificate-requests/{$req->id}/process", [
            'status' => 'ready',
        ])->assertForbidden();
    }

    public function test_invalid_status_on_process_is_rejected(): void
    {
        [, $student] = $this->studentWithRecord();
        $req = CertificateRequest::factory()->create([
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->agent());
        $this->patchJson("/api/certificate-requests/{$req->id}/process", [
            'status' => 'whatever',
        ])->assertStatus(422)->assertJsonValidationErrors(['status']);
    }
}
