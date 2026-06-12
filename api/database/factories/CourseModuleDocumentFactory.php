<?php

namespace Database\Factories;

use App\Models\CourseMaterial;
use App\Models\CourseModuleDocument;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CourseModuleDocument>
 */
class CourseModuleDocumentFactory extends Factory
{
    protected $model = CourseModuleDocument::class;

    public function definition(): array
    {
        return [
            'course_material_id' => CourseMaterial::factory(),
            'file_path' => 'course_materials/'.$this->faker->uuid().'.pdf',
            'original_filename' => $this->faker->word().'.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => $this->faker->numberBetween(10_000, 5_000_000),
            'position' => 0,
        ];
    }
}
