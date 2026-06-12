<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyTeacherStudentsTest extends TestCase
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

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/me/teacher-students')->assertUnauthorized();
    }

    public function test_non_teacher_returns_404(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->getJson('/api/me/teacher-students')->assertNotFound();
    }

    public function test_teacher_with_no_subjects_returns_empty_paginated_data(): void
    {
        Sanctum::actingAs($this->teacher());
        $response = $this->getJson('/api/me/teacher-students')->assertOk();
        $this->assertSame([], $response->json('data'));
        $this->assertSame(0, $response->json('meta.total'));
    }

    public function test_teacher_sees_students_of_classes_where_their_subjects_are_taught(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);

        $mySubject = Subject::factory()->create();
        $other = Subject::factory()->create();
        $teacher->subjectsTaught()->attach([$mySubject->id]);

        // Class A has my subject — students here should appear.
        $classA = ClassGroup::factory()->create();
        $classA->subjects()->sync([$mySubject->id]);
        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $classA->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $classA->id]);

        // Class B teaches a DIFFERENT subject — its student must NOT appear.
        $classB = ClassGroup::factory()->create();
        $classB->subjects()->sync([$other->id]);
        $studentC = Student::factory()->create();
        Enrollment::factory()->for($studentC)->create(['class_group_id' => $classB->id]);

        $response = $this->getJson('/api/me/teacher-students')->assertOk();
        $ids = collect($response->json('data'))->pluck('id')->sort()->values()->all();
        $this->assertEquals(collect([$studentA->id, $studentB->id])->sort()->values()->all(), $ids);
    }

    public function test_class_group_id_filter_narrows_to_one_class(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);

        $subject = Subject::factory()->create();
        $teacher->subjectsTaught()->attach([$subject->id]);

        $classA = ClassGroup::factory()->create();
        $classB = ClassGroup::factory()->create();
        $classA->subjects()->sync([$subject->id]);
        $classB->subjects()->sync([$subject->id]);

        $studentA = Student::factory()->create();
        $studentB = Student::factory()->create();
        Enrollment::factory()->for($studentA)->create(['class_group_id' => $classA->id]);
        Enrollment::factory()->for($studentB)->create(['class_group_id' => $classB->id]);

        $response = $this->getJson("/api/me/teacher-students?class_group_id={$classA->id}")
            ->assertOk();
        $ids = collect($response->json('data'))->pluck('id')->all();
        $this->assertEquals([$studentA->id], $ids);
    }

    public function test_filter_to_a_class_outside_my_curriculum_returns_empty(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);

        $mySubject = Subject::factory()->create();
        $other = Subject::factory()->create();
        $teacher->subjectsTaught()->attach([$mySubject->id]);

        $classOutside = ClassGroup::factory()->create();
        $classOutside->subjects()->sync([$other->id]); // not mine
        $student = Student::factory()->create();
        Enrollment::factory()->for($student)->create(['class_group_id' => $classOutside->id]);

        $response = $this->getJson("/api/me/teacher-students?class_group_id={$classOutside->id}")
            ->assertOk();
        $this->assertSame([], $response->json('data'));
    }
}
