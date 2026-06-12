<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseMaterial;
use App\Models\CourseMaterialComment;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseMaterialCommentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function admin(): User { return tap(User::factory()->create())->assignRole('admin'); }
    private function teacher(): User { return tap(User::factory()->create())->assignRole('teacher'); }
    private function studentUser(): User { return tap(User::factory()->create())->assignRole('student'); }

    public function test_unauthenticated_cannot_post(): void
    {
        $material = CourseMaterial::factory()->create();
        $this->postJson("/api/course-materials/{$material->id}/comments", ['body' => 'hi'])
            ->assertUnauthorized();
    }

    public function test_uploading_teacher_can_post_a_comment(): void
    {
        $teacher = $this->teacher();
        $material = CourseMaterial::factory()->create(['teacher_id' => $teacher->id]);
        Sanctum::actingAs($teacher);

        $this->postJson("/api/course-materials/{$material->id}/comments", ['body' => 'Bonjour à tous.'])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Bonjour à tous.')
            ->assertJsonPath('data.user_id', $teacher->id);
    }

    public function test_enrolled_student_can_post_and_list(): void
    {
        $studentUser = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $studentUser->id]);
        $group = ClassGroup::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);
        $material = CourseMaterial::factory()->create(['class_group_id' => $group->id]);

        Sanctum::actingAs($studentUser);

        $this->postJson("/api/course-materials/{$material->id}/comments", ['body' => 'Question.'])
            ->assertCreated();

        $this->getJson("/api/course-materials/{$material->id}/comments")
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_non_enrolled_student_cannot_post(): void
    {
        $studentUser = $this->studentUser();
        Student::factory()->create(['user_id' => $studentUser->id]);
        $material = CourseMaterial::factory()->create();

        Sanctum::actingAs($studentUser);

        $this->postJson("/api/course-materials/{$material->id}/comments", ['body' => 'sneaky'])
            ->assertForbidden();
    }

    public function test_validation_rejects_empty_body(): void
    {
        $material = CourseMaterial::factory()->create();
        Sanctum::actingAs($this->admin());

        $this->postJson("/api/course-materials/{$material->id}/comments", [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['body']);
    }

    public function test_author_can_delete_own_comment(): void
    {
        $teacher = $this->teacher();
        $material = CourseMaterial::factory()->create(['teacher_id' => $teacher->id]);
        $comment = CourseMaterialComment::factory()->create([
            'course_material_id' => $material->id,
            'user_id' => $teacher->id,
        ]);
        Sanctum::actingAs($teacher);

        $this->deleteJson("/api/course-materials/{$material->id}/comments/{$comment->id}")
            ->assertNoContent();
        $this->assertDatabaseMissing('course_material_comments', ['id' => $comment->id]);
    }

    public function test_other_student_cannot_delete_someone_elses_comment(): void
    {
        $owner = $this->studentUser();
        $student = Student::factory()->create(['user_id' => $owner->id]);
        $group = ClassGroup::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $group->id]);
        $material = CourseMaterial::factory()->create(['class_group_id' => $group->id]);
        $comment = CourseMaterialComment::factory()->create([
            'course_material_id' => $material->id,
            'user_id' => $owner->id,
        ]);

        $intruderUser = $this->studentUser();
        $intruderStudent = Student::factory()->create(['user_id' => $intruderUser->id]);
        Enrollment::factory()->for($intruderStudent)->create(['class_group_id' => $group->id]);
        Sanctum::actingAs($intruderUser);

        $this->deleteJson("/api/course-materials/{$material->id}/comments/{$comment->id}")
            ->assertForbidden();
    }

    public function test_admin_can_delete_any_comment(): void
    {
        $material = CourseMaterial::factory()->create();
        $comment = CourseMaterialComment::factory()->create(['course_material_id' => $material->id]);
        Sanctum::actingAs($this->admin());

        $this->deleteJson("/api/course-materials/{$material->id}/comments/{$comment->id}")
            ->assertNoContent();
    }
}
