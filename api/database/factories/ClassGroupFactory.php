<?php

namespace Database\Factories;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Department;
use App\Models\Level;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ClassGroup>
 */
class ClassGroupFactory extends Factory
{
    protected $model = ClassGroup::class;

    public function definition(): array
    {
        return [
            'name' => 'GRP-'.strtoupper($this->faker->unique()->bothify('???-##')),
            'department_id' => Department::factory(),
            'specialty_id' => null,
            'academic_year_id' => AcademicYear::factory(),
            'level_id' => Level::factory(),
            'capacity' => $this->faker->numberBetween(20, 30),
        ];
    }
}
