<?php

namespace Database\Factories;

use App\Models\Level;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Level>
 */
class LevelFactory extends Factory
{
    protected $model = Level::class;

    public function definition(): array
    {
        return [
            'name' => 'L'.$this->faker->unique()->numberBetween(1, 99),
            'rank' => $this->faker->numberBetween(1, 10),
        ];
    }
}
