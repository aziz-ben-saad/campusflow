<?php

namespace Database\Factories;

use App\Models\News;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<News>
 */
class NewsFactory extends Factory
{
    protected $model = News::class;

    public function definition(): array
    {
        return [
            'title' => $this->faker->sentence(6),
            'excerpt' => $this->faker->sentence(15),
            'body' => $this->faker->paragraphs(3, true),
            'published_at' => $this->faker->dateTimeBetween('-1 month', 'now'),
            'author_id' => User::factory()->afterCreating(fn (User $u) => $u->assignRole('agent')),
        ];
    }

    public function draft(): self
    {
        return $this->state(fn () => ['published_at' => null]);
    }

    public function scheduled(): self
    {
        return $this->state(fn () => [
            'published_at' => $this->faker->dateTimeBetween('+1 day', '+1 month'),
        ]);
    }
}
