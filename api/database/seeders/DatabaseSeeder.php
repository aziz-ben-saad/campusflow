<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            SettingSeeder::class,
            DepartmentSeeder::class,
            SpecialtySeeder::class,
            AcademicYearSeeder::class,
            AcademicCalendarEventSeeder::class,
            LevelSeeder::class,
            ClassGroupSeeder::class,
            SubjectSeeder::class,
            TeacherSeeder::class,
            StudentSeeder::class,
            CourseSessionSeeder::class,
            AbsenceSeeder::class,
            NewsSeeder::class,
            EventSeeder::class,
        ]);

        // Default admin (idempotent) — preserves the existing fixture for tests/dev.
        $testUser = User::firstOrCreate(
            ['email' => 'test@example.com'],
            ['name' => 'Test User', 'password' => Hash::make('password')],
        );
        if (! $testUser->hasRole('admin')) {
            $testUser->assignRole('admin');
        }

        // Personal admin account — idempotent on email, survives `migrate:fresh --seed`.
        $bechir = User::firstOrCreate(
            ['email' => 'bechir@meetjourney.ai'],
            ['name' => 'Bechir', 'password' => Hash::make('123456789')],
        );
        if (! $bechir->hasRole('admin')) {
            $bechir->assignRole('admin');
        }

        // Default agent de scolarité — for testing scolarité-only flows
        // (justifications, certificate requests, news/events editorial).
        $agent = User::firstOrCreate(
            ['email' => 'agent@campusflow.test'],
            ['name' => 'Agent Scolarité', 'password' => Hash::make('password')],
        );
        if (! $agent->hasRole('agent')) {
            $agent->assignRole('agent');
        }
    }
}
