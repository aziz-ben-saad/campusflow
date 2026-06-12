<?php

namespace Database\Factories;

use App\Models\Department;
use App\Models\Level;
use App\Models\Subject;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Subject>
 */
class SubjectFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => $this->faker->words(3, true),
            'code' => $this->faker->unique()->regexify('[A-Z]{3}[0-9]{3}'),
            'description' => $this->faker->optional()->sentence(),
            'department_id' => Department::factory(),
            'level_id' => Level::factory(),
        ];
    }
}
