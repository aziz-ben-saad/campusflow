<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User
    {
        return tap(User::factory()->create())->assignRole('admin');
    }

    private function agent(): User
    {
        return tap(User::factory()->create())->assignRole('agent');
    }

    private function student(): User
    {
        return tap(User::factory()->create())->assignRole('student');
    }

    // ===== INDEX =====

    public function test_index_requires_authentication(): void
    {
        $this->getJson('/api/students')->assertStatus(401);
    }

    public function test_student_role_cannot_list_students(): void
    {
        Sanctum::actingAs($this->student());
        $this->getJson('/api/students')->assertStatus(403);
    }

    public function test_admin_can_list_students(): void
    {
        Student::factory()->count(3)->create();
        Sanctum::actingAs($this->admin());

        $this->getJson('/api/students')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'student_number', 'user' => ['id', 'name', 'email']]],
                'meta' => ['current_page', 'last_page', 'total'],
            ])
            ->assertJsonCount(3, 'data');
    }

    public function test_agent_can_list_students(): void
    {
        Student::factory()->count(2)->create();
        Sanctum::actingAs($this->agent());

        $this->getJson('/api/students')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_index_per_page_is_capped_at_100(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/students?per_page=500')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 100);
    }

    // ===== SHOW =====

    public function test_show_requires_authentication(): void
    {
        $student = Student::factory()->create();
        $this->getJson("/api/students/{$student->id}")->assertStatus(401);
    }

    public function test_admin_can_show_student_with_user(): void
    {
        $student = Student::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->getJson("/api/students/{$student->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $student->id)
            ->assertJsonPath('data.user.id', $student->user_id);
    }

    // ===== STORE =====

    public function test_store_requires_authentication(): void
    {
        $this->postJson('/api/students', $this->validStorePayload())->assertStatus(401);
    }

    public function test_student_role_cannot_create_students(): void
    {
        Sanctum::actingAs($this->student());
        $this->postJson('/api/students', $this->validStorePayload())->assertStatus(403);
    }

    public function test_store_validates_required_fields(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/students', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'name', 'email', 'password', 'student_number',
                'cin', 'birth_date', 'birth_place', 'address', 'gender', 'phone',
            ]);
    }

    public function test_store_validates_unique_email(): void
    {
        User::factory()->create(['email' => 'taken@etu.test']);
        Sanctum::actingAs($this->admin());

        $payload = $this->validStorePayload(['email' => 'taken@etu.test']);
        $this->postJson('/api/students', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_store_validates_unique_student_number(): void
    {
        Student::factory()->create(['student_number' => 'ETU-DUPE']);
        Sanctum::actingAs($this->admin());

        $payload = $this->validStorePayload(['student_number' => 'ETU-DUPE']);
        $this->postJson('/api/students', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['student_number']);
    }

    public function test_admin_can_create_student_with_user_and_role(): void
    {
        Sanctum::actingAs($this->admin());
        $payload = $this->validStorePayload();

        $this->postJson('/api/students', $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.student_number', $payload['student_number'])
            ->assertJsonPath('data.user.email', $payload['email']);

        $this->assertDatabaseHas('students', ['student_number' => $payload['student_number']]);
        $this->assertDatabaseHas('users', ['email' => $payload['email']]);

        $createdUser = User::where('email', $payload['email'])->first();
        $this->assertTrue($createdUser->hasRole('student'));
    }

    public function test_agent_can_create_student(): void
    {
        Sanctum::actingAs($this->agent());
        $this->postJson('/api/students', $this->validStorePayload())->assertStatus(201);
    }

    // ===== UPDATE =====

    public function test_update_requires_authentication(): void
    {
        $student = Student::factory()->create();
        $this->putJson("/api/students/{$student->id}", ['phone' => '+216'])
            ->assertStatus(401);
    }

    public function test_student_role_cannot_update(): void
    {
        $student = Student::factory()->create();
        Sanctum::actingAs($this->student());
        $this->putJson("/api/students/{$student->id}", ['phone' => '+216'])->assertStatus(403);
    }

    public function test_admin_can_update_student_fields(): void
    {
        $student = Student::factory()->create(['phone' => '+0']);
        Sanctum::actingAs($this->admin());

        $this->patchJson("/api/students/{$student->id}", ['phone' => '+21612345678'])
            ->assertOk()
            ->assertJsonPath('data.phone', '+21612345678');
    }

    // ===== DESTROY (cascade) =====

    public function test_destroy_requires_authentication(): void
    {
        $student = Student::factory()->create();
        $this->deleteJson("/api/students/{$student->id}")->assertStatus(401);
    }

    public function test_admin_can_destroy_student_and_cascades_user(): void
    {
        $student = Student::factory()->create();
        $userId = $student->user_id;
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/students/{$student->id}")->assertNoContent();

        $this->assertDatabaseMissing('students', ['id' => $student->id]);
        $this->assertDatabaseMissing('users', ['id' => $userId]);
    }

    private function validStorePayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Test Étudiant',
            'email' => 'test.student@etu.test',
            'password' => 'password123',
            'student_number' => 'ETU-'.now()->format('YmdHis'),
            'cin' => str_pad((string) random_int(10000000, 99999999), 8, '0', STR_PAD_LEFT),
            'birth_date' => '2005-01-15',
            'birth_place' => 'Tunis',
            'address' => '12 rue de la République, Tunis',
            'gender' => 'F',
            'phone' => '+21698765432',
        ], $overrides);
    }
}
