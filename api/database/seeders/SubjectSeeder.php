<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Level;
use App\Models\Subject;
use Illuminate\Database\Seeder;

class SubjectSeeder extends Seeder
{
    public function run(): void
    {
        $info = Department::where('code', 'INFO')->first();
        $gc = Department::where('code', 'GC')->first();
        $l1 = Level::where('name', 'L1')->first();
        $l2 = Level::where('name', 'L2')->first();

        if (!$info || !$l1) {
            return;
        }

        $subjects = [
            ['name' => 'Algorithmique', 'code' => 'ALGO101', 'department_id' => $info->id, 'level_id' => $l1->id],
            ['name' => 'Programmation Orientée Objet', 'code' => 'POO201', 'department_id' => $info->id, 'level_id' => $l2?->id ?? $l1->id],
            ['name' => 'Bases de données', 'code' => 'BD201', 'department_id' => $info->id, 'level_id' => $l2?->id ?? $l1->id],
            ['name' => 'Mathématiques L1', 'code' => 'MATH101', 'department_id' => $info->id, 'level_id' => $l1->id],
        ];

        if ($gc) {
            $subjects[] = ['name' => 'Mécanique des fluides', 'code' => 'MF201', 'department_id' => $gc->id, 'level_id' => $l2?->id ?? $l1->id];
        }

        foreach ($subjects as $data) {
            Subject::firstOrCreate(['code' => $data['code']], $data);
        }
    }
}
