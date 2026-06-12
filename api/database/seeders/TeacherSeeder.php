<?php

namespace Database\Seeders;

use App\Models\ClassGroup;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class TeacherSeeder extends Seeder
{
    public function run(): void
    {
        $teachers = [
            [
                'name' => 'Anis Hamdi',
                'email' => 'anis.hamdi@enseignant.test',
                // Subject codes this teacher teaches (subject_teacher pivot).
                'subject_codes' => ['ALGO101', 'POO201', 'BD201'],
            ],
            [
                'name' => 'Faten Ben Salah',
                'email' => 'faten.bensalah@enseignant.test',
                'subject_codes' => ['MATH101', 'MF201'],
            ],
        ];

        // Class-group curriculum (class_group_subject pivot). Without this the
        // teacher's "teaching_in_classes" intersection (subject_teacher ∩
        // class_group_subject) is empty — and the NewAssignmentModal's Groupe
        // dropdown ends up with no options.
        $curriculum = [
            'L1-INFO-A' => ['ALGO101', 'MATH101'],
            'L2-INFO-GL-A' => ['POO201', 'BD201'],
            'L1-GC-A' => ['MF201'],
        ];

        foreach ($curriculum as $groupName => $codes) {
            $group = ClassGroup::where('name', $groupName)->first();
            if (! $group) {
                continue;
            }
            $subjectIds = Subject::whereIn('code', $codes)->pluck('id');
            // syncWithoutDetaching is idempotent — re-running won't duplicate
            // pivot rows and won't tear down anything an admin added manually.
            $group->subjects()->syncWithoutDetaching($subjectIds);
        }

        foreach ($teachers as $data) {
            $user = User::firstOrCreate(
                ['email' => $data['email']],
                ['name' => $data['name'], 'password' => Hash::make('password')],
            );
            if (! $user->hasRole('teacher')) {
                $user->assignRole('teacher');
            }

            $subjectIds = Subject::whereIn('code', $data['subject_codes'])->pluck('id');
            $user->subjectsTaught()->syncWithoutDetaching($subjectIds);
        }
    }
}
