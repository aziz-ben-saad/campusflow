<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use Illuminate\Database\Seeder;

class AcademicYearSeeder extends Seeder
{
    public const YEARS = [
        ['name' => '2024-2025', 'starts_on' => '2024-09-01', 'ends_on' => '2025-06-30'],
        ['name' => '2025-2026', 'starts_on' => '2025-09-01', 'ends_on' => '2026-06-30'],
        ['name' => '2026-2027', 'starts_on' => '2026-09-01', 'ends_on' => '2027-06-30'],
    ];

    public function run(): void
    {
        foreach (self::YEARS as $row) {
            AcademicYear::firstOrCreate(['name' => $row['name']], $row);
        }
    }
}
