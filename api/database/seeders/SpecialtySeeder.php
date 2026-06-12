<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Specialty;
use Illuminate\Database\Seeder;

class SpecialtySeeder extends Seeder
{
    public const SPECIALTIES = [
        'INFO' => [
            ['name' => 'Génie Logiciel', 'code' => 'GL'],
            ['name' => 'Intelligence Artificielle', 'code' => 'IA'],
            ['name' => 'Systèmes et Réseaux', 'code' => 'SR'],
        ],
        'GC' => [
            ['name' => 'Structures', 'code' => 'GC-STR'],
            ['name' => 'Hydraulique', 'code' => 'GC-HYD'],
        ],
        'GE' => [
            ['name' => 'Électronique', 'code' => 'GE-ELN'],
            ['name' => 'Énergie', 'code' => 'GE-ENR'],
        ],
        'GM' => [
            ['name' => 'Mécanique de Conception', 'code' => 'GM-CON'],
        ],
    ];

    public function run(): void
    {
        foreach (self::SPECIALTIES as $departmentCode => $rows) {
            $department = Department::where('code', $departmentCode)->first();

            if (! $department) {
                continue;
            }

            foreach ($rows as $row) {
                Specialty::firstOrCreate(
                    ['code' => $row['code']],
                    [
                        'department_id' => $department->id,
                        'name' => $row['name'],
                    ],
                );
            }
        }
    }
}
