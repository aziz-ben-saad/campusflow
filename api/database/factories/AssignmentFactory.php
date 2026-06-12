<?php

namespace Database\Factories;

use App\Models\Assignment;
use App\Models\ClassGroup;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Assignment>
 */
class AssignmentFactory extends Factory
{
    protected $model = Assignment::class;

    public function definition(): array
    {
        return [
            'subject_id' => Subject::factory(),
            'class_group_id' => ClassGroup::factory(),
            'teacher_id' => User::factory()->afterCreating(fn (User $u) => $u->assignRole('teacher')),
            'title' => $this->faker->sentence(4),
            'type' => $this->faker->randomElement(Assignment::TYPES),
            'max_score' => 20,
            'due_date' => $this->faker->date(),
            'description' => $this->faker->optional()->paragraph(),
            'published_at' => null,
            'status' => 'draft',
        ];
    }

    public function published(): self
    {
        return $this->state(fn () => ['published_at' => now(), 'status' => 'published']);
    }

    public function submitted(): self
    {
        return $this->state(fn () => ['status' => 'submitted']);
    }
}
