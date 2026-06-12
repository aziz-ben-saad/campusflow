<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuditLogTest extends TestCase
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

    private function validStorePayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Audit Étudiant',
            'email' => 'audit.student@etu.test',
            'password' => 'password123',
            'student_number' => 'ETU-AUDIT-'.now()->format('YmdHis'),
            'cin' => '12345678',
            'birth_date' => '2005-01-15',
            'birth_place' => 'Tunis',
            'address' => '12 rue Test',
            'gender' => 'F',
            'phone' => '+21698765432',
        ], $overrides);
    }

    // ===== MODEL EVENTS =====

    public function test_creating_a_student_records_an_audit_row(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $this->postJson('/api/students', $this->validStorePayload())->assertStatus(201);

        $log = AuditLog::query()
            ->where('auditable_type', Student::class)
            ->where('event', AuditLog::EVENT_CREATED)
            ->latest('id')
            ->first();

        $this->assertNotNull($log);
        $this->assertSame($admin->id, $log->user_id);
        $this->assertNull($log->old_values);
        $this->assertSame('12345678', $log->new_values['cin']);
        $this->assertSame('F', $log->new_values['gender']);
        $this->assertArrayNotHasKey('id', $log->new_values);
        $this->assertArrayNotHasKey('created_at', $log->new_values);
    }

    public function test_updating_a_student_records_only_changed_fields(): void
    {
        $admin = $this->admin();
        $student = Student::factory()->create([
            'cin' => '11111111',
            'phone' => '+216OLD',
            'address' => 'Ancien',
        ]);
        Sanctum::actingAs($admin);

        $this->patchJson("/api/students/{$student->id}", [
            'phone' => '+216NEW',
            'address' => 'Nouveau',
        ])->assertOk();

        $log = AuditLog::query()
            ->where('auditable_type', Student::class)
            ->where('auditable_id', $student->id)
            ->where('event', AuditLog::EVENT_UPDATED)
            ->latest('id')
            ->first();

        $this->assertNotNull($log);
        $this->assertSame($admin->id, $log->user_id);
        $this->assertEqualsCanonicalizing(['phone', 'address'], array_keys($log->new_values));
        $this->assertSame('+216NEW', $log->new_values['phone']);
        $this->assertSame('Nouveau', $log->new_values['address']);
        $this->assertSame('+216OLD', $log->old_values['phone']);
        $this->assertSame('Ancien', $log->old_values['address']);
        // Untouched cin must NOT appear in the diff.
        $this->assertArrayNotHasKey('cin', $log->new_values);
    }

    public function test_updating_with_no_change_does_not_record_an_audit(): void
    {
        $admin = $this->admin();
        $student = Student::factory()->create(['phone' => '+216SAME']);
        AuditLog::query()->delete();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/students/{$student->id}", ['phone' => '+216SAME'])->assertOk();

        $this->assertSame(0, AuditLog::query()
            ->where('auditable_type', Student::class)
            ->where('event', AuditLog::EVENT_UPDATED)
            ->count());
    }

    public function test_destroying_a_student_records_a_deleted_audit_row(): void
    {
        $admin = $this->admin();
        $student = Student::factory()->create(['cin' => '99999999']);
        $studentId = $student->id;
        Sanctum::actingAs($admin);

        $this->deleteJson("/api/students/{$student->id}")->assertNoContent();

        $log = AuditLog::query()
            ->where('auditable_type', Student::class)
            ->where('auditable_id', $studentId)
            ->where('event', AuditLog::EVENT_DELETED)
            ->latest('id')
            ->first();

        $this->assertNotNull($log);
        $this->assertSame($admin->id, $log->user_id);
        $this->assertSame('99999999', $log->old_values['cin']);
        $this->assertNull($log->new_values);
    }

    // ===== ENDPOINT =====

    public function test_index_requires_authentication(): void
    {
        $this->getJson('/api/audit-logs')->assertStatus(401);
    }

    public function test_non_admin_is_forbidden(): void
    {
        Sanctum::actingAs($this->agent());
        $this->getJson('/api/audit-logs')->assertStatus(403);

        Sanctum::actingAs($this->studentUser());
        $this->getJson('/api/audit-logs')->assertStatus(403);
    }

    public function test_admin_can_list_audit_logs_filtered_by_target(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $student = Student::factory()->create();
        $student->update(['phone' => '+216NEW']);
        // Another student to ensure filtering works.
        $other = Student::factory()->create();
        $other->update(['phone' => '+216OTHER']);

        $this->getJson("/api/audit-logs?auditable_type=Student&auditable_id={$student->id}")
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'event', 'user_id', 'old_values', 'new_values', 'created_at']],
                'meta' => ['current_page', 'total'],
            ])
            ->assertJsonFragment(['auditable_id' => $student->id]);

        $logs = AuditLog::query()
            ->where('auditable_type', Student::class)
            ->where('auditable_id', $student->id)
            ->count();
        $this->assertSame(2, $logs); // created + updated
    }

    public function test_unknown_auditable_type_alias_returns_empty(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/audit-logs?auditable_type=Hacker&auditable_id=1')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_per_page_is_clamped_to_100(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/audit-logs?per_page=500')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 100);
    }

    public function test_index_eager_loads_user_to_avoid_n_plus_one(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        // Generate 5 audit rows to make N+1 visible if it exists.
        Student::factory()->count(5)->create()->each(fn ($s) => $s->update(['phone' => '+216'.$s->id]));

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/audit-logs?per_page=20')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(8, $count, "Index ran $count queries — likely N+1 on user.");
    }
}
