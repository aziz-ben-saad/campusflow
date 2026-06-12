<?php

namespace Database\Factories;

use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Student>
 */
class StudentFactory extends Factory
{
    protected $model = Student::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'student_number' => 'ETU-'.$this->faker->unique()->numerify('########'),
            'cin' => $this->faker->unique()->numerify('########'),
            'birth_date' => $this->faker->dateTimeBetween('-25 years', '-18 years')->format('Y-m-d'),
            'birth_place' => $this->faker->city(),
            'address' => $this->faker->streetAddress(),
            'gender' => $this->faker->randomElement(['M', 'F']),
            'phone' => $this->faker->phoneNumber(),
        ];
    }
}
