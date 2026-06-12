<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Level;
use App\Models\Specialty;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class StudentSeeder extends Seeder
{
    public function run(): void
    {
        $info = Department::where('code', 'INFO')->first();
        $gc = Department::where('code', 'GC')->first();
        $gl = Specialty::where('code', 'GL')->first();
        $year2024 = AcademicYear::where('name', '2024-2025')->first();
        $year2025 = AcademicYear::where('name', '2025-2026')->first();
        $l1 = Level::where('name', 'L1')->first();
        $l2 = Level::where('name', 'L2')->first();

        if (! $info || ! $year2025 || ! $l1) {
            return;
        }

        // Pre-resolve the seeded class groups so we can pre-assign students. Without these
        // assignments the absences dashboard sees no enrolled students per group.
        $l1InfoA = ClassGroup::where('name', 'L1-INFO-A')->first();
        $l2InfoGlA = ClassGroup::where('name', 'L2-INFO-GL-A')->first();
        $l1GcA = ClassGroup::where('name', 'L1-GC-A')->first();

        // Demo student in tronc commun (no specialty yet)
        $tronc = $this->makeStudent('Imen Trabelsi', 'imen.trabelsi@etu.test', 'ETU-20250001');
        Enrollment::firstOrCreate(
            ['student_id' => $tronc->id, 'academic_year_id' => $year2025->id],
            [
                'department_id' => $info->id,
                'specialty_id' => null,
                'level_id' => $l1->id,
                'class_group_id' => $l1InfoA?->id,
                'status' => 'enrolled',
            ],
        );

        // Demo student with two enrollments — historized: L1 (2024-2025), then L2 with specialty (2025-2026)
        if ($year2024 && $l2 && $gl) {
            $historized = $this->makeStudent('Mohamed Ben Ali', 'mohamed.benali@etu.test', 'ETU-20240015');
            Enrollment::firstOrCreate(
                ['student_id' => $historized->id, 'academic_year_id' => $year2024->id],
                [
                    'department_id' => $info->id,
                    'specialty_id' => null,
                    'level_id' => $l1->id,
                    'class_group_id' => null, // 2024-2025 group not seeded — keep null on purpose
                    'status' => 'enrolled',
                ],
            );
            Enrollment::firstOrCreate(
                ['student_id' => $historized->id, 'academic_year_id' => $year2025->id],
                [
                    'department_id' => $info->id,
                    'specialty_id' => $gl->id,
                    'level_id' => $l2->id,
                    'class_group_id' => $l2InfoGlA?->id,
                    'status' => 'enrolled',
                ],
            );
        }

        // Demo student in a different department
        if ($gc) {
            $gcStudent = $this->makeStudent('Salma Mansouri', 'salma.mansouri@etu.test', 'ETU-20250042');
            Enrollment::firstOrCreate(
                ['student_id' => $gcStudent->id, 'academic_year_id' => $year2025->id],
                [
                    'department_id' => $gc->id,
                    'specialty_id' => null,
                    'level_id' => $l1->id,
                    'class_group_id' => $l1GcA?->id,
                    'status' => 'enrolled',
                ],
            );
        }

        // Extra fillers — realistic group sizes mean the absence stats dashboard has meaningful data.
        $fillers = [
            ['Yassine Khaled', 'yassine.khaled@etu.test', 'ETU-20250010', $info, null, $l1, $l1InfoA],
            ['Nour Bouzidi', 'nour.bouzidi@etu.test', 'ETU-20250011', $info, null, $l1, $l1InfoA],
            ['Karim Ferchichi', 'karim.ferchichi@etu.test', 'ETU-20250020', $info, $gl, $l2, $l2InfoGlA],
            ['Sarra Mejri', 'sarra.mejri@etu.test', 'ETU-20250043', $gc, null, $l1, $l1GcA],
        ];
        foreach ($fillers as [$name, $email, $num, $dept, $spec, $level, $group]) {
            if (! $dept || ! $level) continue;
            $student = $this->makeStudent($name, $email, $num);
            Enrollment::firstOrCreate(
                ['student_id' => $student->id, 'academic_year_id' => $year2025->id],
                [
                    'department_id' => $dept->id,
                    'specialty_id' => $spec?->id,
                    'level_id' => $level->id,
                    'class_group_id' => $group?->id,
                    'status' => 'enrolled',
                ],
            );
        }
    }

    private function makeStudent(string $name, string $email, string $studentNumber): Student
    {
        $user = User::firstOrCreate(
            ['email' => $email],
            ['name' => $name, 'password' => Hash::make('password')],
        );

        if (! $user->hasRole('student')) {
            $user->assignRole('student');
        }

        // Generate a deterministic CIN from the student number digits.
        $digits = preg_replace('/\D/', '', $studentNumber);
        $cin = str_pad(substr($digits, -8), 8, '0', STR_PAD_LEFT);

        return Student::firstOrCreate(
            ['user_id' => $user->id],
            [
                'student_number' => $studentNumber,
                'cin' => $cin,
            ],
        );
    }
}
