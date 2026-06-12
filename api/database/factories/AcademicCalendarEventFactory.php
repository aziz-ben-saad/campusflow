<?php

namespace Database\Factories;

use App\Models\AcademicCalendarEvent;
use App\Models\AcademicYear;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AcademicCalendarEvent>
 */
class AcademicCalendarEventFactory extends Factory
{
    protected $model = AcademicCalendarEvent::class;

    public function definition(): array
    {
        return [
            'academic_year_id' => AcademicYear::factory(),
            'title' => $this->faker->sentence(4),
            'description' => null,
            'starts_on' => $this->faker->date(),
            'ends_on' => null,
            'kind' => $this->faker->randomElement(AcademicCalendarEvent::KINDS),
            'color' => '#94a3b8',
        ];
    }
}
