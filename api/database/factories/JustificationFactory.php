<?php

namespace Database\Factories;

use App\Models\Absence;
use App\Models\Justification;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Justification>
 */
class JustificationFactory extends Factory
{
    protected $model = Justification::class;

    public function definition(): array
    {
        return [
            'absence_id' => Absence::factory(),
            'reason' => $this->faker->sentence(8),
            'file_path' => null,
            'original_filename' => null,
            'status' => 'pending',
            'validated_by' => null,
            'validated_at' => null,
            'validation_note' => null,
        ];
    }
}
