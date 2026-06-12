<?php

namespace Database\Factories;

use App\Models\Assignment;
use App\Models\Grade;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Grade>
 */
class GradeFactory extends Factory
{
    protected $model = Grade::class;

    public function definition(): array
    {
        return [
            'assignment_id' => Assignment::factory(),
            'student_id' => Student::factory(),
            'score' => $this->faker->randomFloat(2, 0, 20),
            'comment' => $this->faker->optional()->sentence(),
            'graded_by' => null,
            'graded_at' => now(),
        ];
    }
}
