<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Department;
use App\Models\Level;
use App\Models\Specialty;
use Illuminate\Database\Seeder;

class ClassGroupSeeder extends Seeder
{
    public function run(): void
    {
        $year2025 = AcademicYear::where('name', '2025-2026')->first();
        if (! $year2025) {
            return;
        }

        $info = Department::where('code', 'INFO')->first();
        $gc = Department::where('code', 'GC')->first();
        $gl = Specialty::where('code', 'GL')->first();
        $l1 = Level::where('name', 'L1')->first();
        $l2 = Level::where('name', 'L2')->first();

        $rows = [];

        if ($info && $l1) {
            $rows[] = [
                'name' => 'L1-INFO-A',
                'department_id' => $info->id,
                'specialty_id' => null,
                'academic_year_id' => $year2025->id,
                'level_id' => $l1->id,
                'capacity' => 25,
            ];
        }

        if ($info && $gl && $l2) {
            $rows[] = [
                'name' => 'L2-INFO-GL-A',
                'department_id' => $info->id,
                'specialty_id' => $gl->id,
                'academic_year_id' => $year2025->id,
                'level_id' => $l2->id,
                'capacity' => 25,
            ];
        }

        if ($gc && $l1) {
            $rows[] = [
                'name' => 'L1-GC-A',
                'department_id' => $gc->id,
                'specialty_id' => null,
                'academic_year_id' => $year2025->id,
                'level_id' => $l1->id,
                'capacity' => 25,
            ];
        }

        foreach ($rows as $row) {
            ClassGroup::firstOrCreate(
                ['name' => $row['name'], 'academic_year_id' => $row['academic_year_id']],
                $row,
            );
        }
    }
}
