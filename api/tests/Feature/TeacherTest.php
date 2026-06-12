<?php

namespace Tests\Feature;

use App\Models\CourseSession;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TeacherTest extends TestCase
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
    private function student(): User { return tap(User::factory()->create())->assignRole('student'); }

    public function test_unauthenticated_index_returns_401(): void
    {
        $this->getJson('/api/teachers')->assertStatus(401);
    }

    public function test_agent_cannot_list_teachers_admin_only(): void
    {
        Sanctum::actingAs($this->agent());
        $this->getJson('/api/teachers')->assertStatus(403);
    }

    public function test_admin_lists_only_users_with_teacher_role(): void
    {
        $this->teacher();
        $this->teacher();
        $this->student();
        $this->agent();

        Sanctum::actingAs($this->admin());

        $this->getJson('/api/teachers')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_search_filter_works(): void
    {
        tap(User::factory()->create(['name' => 'Anis Hamdi']))->assignRole('teacher');
        tap(User::factory()->create(['name' => 'Faten Ben Salah']))->assignRole('teacher');

        Sanctum::actingAs($this->admin());

        $this->getJson('/api/teachers?q=anis')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Anis Hamdi');
    }

    public function test_validation_requires_name_email_password(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/teachers', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_validation_rejects_duplicate_email(): void
    {
        $existing = User::factory()->create(['email' => 'taken@enseignant.test']);
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/teachers', [
            'name' => 'Test',
            'email' => 'taken@enseignant.test',
            'password' => 'password123',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);
    }

    public function test_admin_can_create_a_teacher_and_role_is_assigned(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/teachers', [
            'name' => 'Mohamed Riahi',
            'email' => 'mohamed.riahi@enseignant.test',
            'password' => 'password123',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Mohamed Riahi')
            ->assertJsonPath('data.email', 'mohamed.riahi@enseignant.test');

        $created = User::where('email', 'mohamed.riahi@enseignant.test')->first();
        $this->assertNotNull($created);
        $this->assertTrue($created->hasRole('teacher'));
    }

    public function test_agent_cannot_create_a_teacher(): void
    {
        Sanctum::actingAs($this->agent());

        $this->postJson('/api/teachers', [
            'name' => 'X',
            'email' => 'x@x.test',
            'password' => 'password123',
        ])->assertStatus(403);
    }

    public function test_show_returns_404_for_a_non_teacher_user(): void
    {
        $student = $this->student();
        Sanctum::actingAs($this->admin());

        $this->getJson("/api/teachers/{$student->id}")->assertStatus(404);
    }

    public function test_admin_can_update_teacher_name_and_email(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/teachers/{$teacher->id}", [
            'name' => 'Nouveau Nom',
            'email' => 'nouveau@enseignant.test',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Nouveau Nom')
            ->assertJsonPath('data.email', 'nouveau@enseignant.test');
    }

    public function test_update_keeps_password_when_field_omitted(): void
    {
        $teacher = $this->teacher();
        $hashBefore = $teacher->password;
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/teachers/{$teacher->id}", [
            'name' => 'Nom mis à jour',
        ])->assertOk();

        $teacher->refresh();
        $this->assertSame($hashBefore, $teacher->password, 'Password should not change when omitted.');
    }

    public function test_update_changes_password_when_provided(): void
    {
        $teacher = $this->teacher();
        $hashBefore = $teacher->password;
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/teachers/{$teacher->id}", [
            'password' => 'nouveau-password-123',
        ])->assertOk();

        $teacher->refresh();
        $this->assertNotSame($hashBefore, $teacher->password);
    }

    public function test_update_rejects_email_in_use_by_another_user(): void
    {
        $teacherA = $this->teacher();
        $teacherB = tap(User::factory()->create(['email' => 'b@enseignant.test']))->assignRole('teacher');
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/teachers/{$teacherA->id}", [
            'email' => 'b@enseignant.test',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);
    }

    public function test_update_allows_keeping_same_email(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/teachers/{$teacher->id}", [
            'email' => $teacher->email,
            'name' => 'Same Email Name',
        ])->assertOk();
    }

    public function test_admin_can_delete_a_teacher_with_no_sessions(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/teachers/{$teacher->id}")->assertNoContent();
        $this->assertDatabaseMissing('users', ['id' => $teacher->id]);
    }

    public function test_delete_blocked_with_422_when_teacher_has_sessions(): void
    {
        $teacher = $this->teacher();
        CourseSession::factory()->create(['teacher_id' => $teacher->id]);

        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/teachers/{$teacher->id}")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['teacher']);

        $this->assertDatabaseHas('users', ['id' => $teacher->id]);
    }
}
