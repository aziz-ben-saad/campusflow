<?php

namespace Database\Factories;

use App\Models\CourseMaterial;
use App\Models\CourseMaterialComment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CourseMaterialComment>
 */
class CourseMaterialCommentFactory extends Factory
{
    protected $model = CourseMaterialComment::class;

    public function definition(): array
    {
        return [
            'course_material_id' => CourseMaterial::factory(),
            'user_id' => User::factory(),
            'body' => $this->faker->paragraph(),
        ];
    }
}
