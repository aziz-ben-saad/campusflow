<?php

namespace Database\Seeders;

use App\Models\Department;
use Illuminate\Database\Seeder;

class DepartmentSeeder extends Seeder
{
    public const DEPARTMENTS = [
        ['name' => 'Informatique', 'code' => 'INFO', 'description' => "Sciences et techniques de l'information."],
        ['name' => 'Génie Civil', 'code' => 'GC', 'description' => 'Construction, structures, infrastructures.'],
        ['name' => 'Génie Électrique', 'code' => 'GE', 'description' => 'Électronique, énergie, automatique.'],
        ['name' => 'Génie Mécanique', 'code' => 'GM', 'description' => 'Conception et fabrication mécanique.'],
    ];

    public function run(): void
    {
        foreach (self::DEPARTMENTS as $row) {
            Department::firstOrCreate(['code' => $row['code']], $row);
        }
    }
}
