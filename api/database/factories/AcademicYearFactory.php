<?php

namespace Database\Factories;

use App\Models\AcademicYear;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AcademicYear>
 */
class AcademicYearFactory extends Factory
{
    protected $model = AcademicYear::class;

    public function definition(): array
    {
        $offset = $this->faker->unique()->numberBetween(0, 30);
        $startYear = 2010 + $offset;

        return [
            'name' => "{$startYear}-".($startYear + 1),
            'starts_on' => "{$startYear}-09-01",
            'ends_on' => ($startYear + 1).'-06-30',
        ];
    }
}
