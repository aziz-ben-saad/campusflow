<?php

namespace Database\Factories;

use App\Models\ClassGroup;
use App\Models\CourseMaterial;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CourseMaterial>
 */
class CourseMaterialFactory extends Factory
{
    protected $model = CourseMaterial::class;

    public function definition(): array
    {
        return [
            'subject_id' => Subject::factory(),
            'class_group_id' => ClassGroup::factory(),
            'teacher_id' => User::factory()->afterCreating(fn (User $u) => $u->assignRole('teacher')),
            'title' => $this->faker->sentence(4),
            'description' => $this->faker->optional()->paragraph(),
            'period' => $this->faker->randomElement(['Semestre 1', 'Semestre 2']),
        ];
    }
}
