<?php

namespace Database\Factories;

use App\Models\Absence;
use App\Models\CourseSession;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Absence>
 */
class AbsenceFactory extends Factory
{
    protected $model = Absence::class;

    public function definition(): array
    {
        return [
            'student_id' => Student::factory(),
            'course_session_id' => CourseSession::factory(),
            'status' => $this->faker->randomElement(Absence::STATUSES),
            'created_by' => null,
        ];
    }
}
