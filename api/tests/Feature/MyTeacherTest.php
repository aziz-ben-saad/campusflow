<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Specialty;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyTeacherTest extends TestCase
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
        $this->getJson('/api/me/teacher')->assertUnauthorized();
    }

    public function test_non_teacher_returns_404(): void
    {
        Sanctum::actingAs($this->studentUser());
        $this->getJson('/api/me/teacher')->assertNotFound();
    }

    public function test_admin_without_teacher_role_returns_404(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/me/teacher')->assertNotFound();
    }

    public function test_teacher_with_no_assignments_returns_zeroed_stats(): void
    {
        Sanctum::actingAs($this->teacher());

        $response = $this->getJson('/api/me/teacher')->assertOk();
        $response->assertJsonPath('data.stats.subjects_count', 0)
            ->assertJsonPath('data.stats.classes_headed_count', 0)
            ->assertJsonPath('data.stats.specialties_headed_count', 0)
            ->assertJsonPath('data.subjects', [])
            ->assertJsonPath('data.head_of_classes', [])
            ->assertJsonPath('data.head_of_specialties', []);
    }

    public function test_teacher_sees_their_subjects_classes_and_specialties(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);

        // 2 subjects taught by this teacher (+ 1 unrelated).
        $s1 = Subject::factory()->create(['code' => 'ALGO101']);
        $s2 = Subject::factory()->create(['code' => 'BD201']);
        Subject::factory()->create(['code' => 'OTHER']);
        $teacher->subjectsTaught()->attach([$s1->id, $s2->id]);

        // Head of one class, but not another.
        $myClass = ClassGroup::factory()->create(['head_teacher_id' => $teacher->id]);
        ClassGroup::factory()->create();

        // Head of one specialty.
        $mySpec = Specialty::factory()->create(['head_teacher_id' => $teacher->id]);
        Specialty::factory()->create();

        $response = $this->getJson('/api/me/teacher')->assertOk();

        $response->assertJsonPath('data.user.id', $teacher->id)
            ->assertJsonPath('data.stats.subjects_count', 2)
            ->assertJsonPath('data.stats.classes_headed_count', 1)
            ->assertJsonPath('data.stats.specialties_headed_count', 1);

        $codes = collect($response->json('data.subjects'))->pluck('code')->sort()->values()->all();
        $this->assertEquals(['ALGO101', 'BD201'], $codes);

        $classIds = collect($response->json('data.head_of_classes'))->pluck('id')->all();
        $this->assertEquals([$myClass->id], $classIds);

        $specIds = collect($response->json('data.head_of_specialties'))->pluck('id')->all();
        $this->assertEquals([$mySpec->id], $specIds);
    }

    public function test_teaching_in_classes_lists_classes_where_my_subjects_are_taught(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);

        // I teach 2 subjects.
        $mySubjectA = Subject::factory()->create(['code' => 'ALGO']);
        $mySubjectB = Subject::factory()->create(['code' => 'BD']);
        $other = Subject::factory()->create(['code' => 'OTHER']);
        $teacher->subjectsTaught()->attach([$mySubjectA->id, $mySubjectB->id]);

        // Class A teaches one of my subjects + 'other' (irrelevant).
        $classA = ClassGroup::factory()->create(['name' => 'L1-INFO-A']);
        $classA->subjects()->sync([$mySubjectA->id, $other->id]);

        // Class B teaches both of my subjects.
        $classB = ClassGroup::factory()->create(['name' => 'L2-INFO-A']);
        $classB->subjects()->sync([$mySubjectA->id, $mySubjectB->id]);

        // Class C teaches none of my subjects — must NOT appear.
        $classC = ClassGroup::factory()->create(['name' => 'L3-MATH']);
        $classC->subjects()->sync([$other->id]);

        $response = $this->getJson('/api/me/teacher')->assertOk();

        $names = collect($response->json('data.teaching_in_classes'))->pluck('name')->sort()->values()->all();
        $this->assertEquals(['L1-INFO-A', 'L2-INFO-A'], $names);
        $this->assertSame(2, $response->json('data.stats.teaching_classes_count'));

        // The nested subjects on each class should be filtered to just my subjects.
        $row = collect($response->json('data.teaching_in_classes'))->firstWhere('name', 'L2-INFO-A');
        $codes = collect($row['subjects'])->pluck('code')->sort()->values()->all();
        $this->assertEquals(['ALGO', 'BD'], $codes);
    }

    public function test_next_sessions_lists_only_future_sessions_of_this_teacher_limit_3(): void
    {
        $teacher = $this->teacher();
        Sanctum::actingAs($teacher);

        // 4 upcoming + 1 past for this teacher.
        for ($i = 1; $i <= 4; $i++) {
            CourseSession::factory()->create([
                'teacher_id' => $teacher->id,
                'session_date' => now()->addDays($i)->toDateString(),
            ]);
        }
        CourseSession::factory()->create([
            'teacher_id' => $teacher->id,
            'session_date' => now()->subDay()->toDateString(),
        ]);
        // One session for ANOTHER teacher — must NOT appear.
        CourseSession::factory()->create([
            'session_date' => now()->addDay()->toDateString(),
        ]);

        $response = $this->getJson('/api/me/teacher')->assertOk();
        $next = $response->json('data.next_sessions');
        $this->assertCount(3, $next);
        $this->assertSame(5, $response->json('data.stats.sessions_total'));
        $this->assertSame(4, $response->json('data.stats.sessions_ahead'));
    }
}
