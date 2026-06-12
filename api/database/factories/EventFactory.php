<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    protected $model = Event::class;

    public function definition(): array
    {
        $start = $this->faker->dateTimeBetween('+1 day', '+1 month');
        $end = (clone $start)->modify('+2 hours');

        return [
            'title' => $this->faker->sentence(5),
            'description' => $this->faker->paragraphs(2, true),
            'location' => $this->faker->randomElement(['Amphi A', 'Amphi B', 'Salle 101', 'Patio']),
            'starts_at' => $start,
            'ends_at' => $end,
            'capacity' => $this->faker->numberBetween(20, 100),
            'published_at' => now()->subDay(),
            'cancelled_at' => null,
            'created_by' => User::factory()->afterCreating(fn (User $u) => $u->assignRole('agent')),
        ];
    }

    public function draft(): self
    {
        return $this->state(fn () => ['published_at' => null]);
    }

    public function cancelled(): self
    {
        return $this->state(fn () => ['cancelled_at' => now()]);
    }
}
