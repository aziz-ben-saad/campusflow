<?php

namespace Database\Factories;

use App\Models\CertificateRequest;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CertificateRequest>
 */
class CertificateRequestFactory extends Factory
{
    protected $model = CertificateRequest::class;

    public function definition(): array
    {
        return [
            'student_id' => Student::factory(),
            'type' => $this->faker->randomElement(CertificateRequest::TYPES),
            'reason' => $this->faker->sentence(8),
            'status' => 'pending',
            'processed_by' => null,
            'processed_at' => null,
            'agent_note' => null,
        ];
    }
}
