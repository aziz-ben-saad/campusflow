<?php

namespace Database\Factories;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CourseSession>
 */
class CourseSessionFactory extends Factory
{
    public function definition(): array
    {
        $startHour = $this->faker->numberBetween(8, 16);
        $start = sprintf('%02d:00', $startHour);
        $end = sprintf('%02d:30', $startHour + 1);

        return [
            'subject_id' => Subject::factory(),
            'teacher_id' => User::factory()->afterCreating(fn (User $u) => $u->assignRole('teacher')),
            'class_group_id' => ClassGroup::factory(),
            'kind' => 'course',
            'session_date' => $this->faker->dateTimeBetween('-1 month', '+1 month')->format('Y-m-d'),
            'start_time' => $start,
            'end_time' => $end,
            'room' => $this->faker->optional()->bothify('Salle ?##'),
        ];
    }
}
