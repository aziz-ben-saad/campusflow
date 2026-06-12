<?php

namespace Database\Seeders;

use App\Models\AcademicCalendarEvent;
use App\Models\AcademicYear;
use Illuminate\Database\Seeder;

class AcademicCalendarEventSeeder extends Seeder
{
    public function run(): void
    {
        $year = AcademicYear::where('name', '2025-2026')->first();
        if (! $year) {
            return;
        }

        // Curated events for the soutenance demo. Idempotent via firstOrCreate
        // on (academic_year_id, title, starts_on).
        $events = [
            // First semester
            ['Rentrée universitaire', '2025-09-15', null, 'period', '#10b981', 'Début des cours, premier semestre.'],
            ['Vacances d\'automne', '2025-10-25', '2025-11-02', 'holiday', '#ec4899', null],
            ['Fête de l\'Évacuation', '2025-10-15', null, 'public_holiday', '#94a3b8', 'Jour férié.'],
            ['Fin de la première période du premier semestre', '2025-11-30', null, 'period', '#3b82f6', 'ING-1 ING-2 ING-3 ING-4'],
            ['Semaine des DS — premier semestre', '2025-12-08', '2025-12-13', 'exam', '#f59e0b', 'Devoirs surveillés.'],
            ['Vacances d\'hiver', '2025-12-22', '2026-01-04', 'holiday', '#ec4899', null],
            ['Examens semestre 1', '2026-01-12', '2026-01-24', 'exam', '#f59e0b', 'Examens finaux du premier semestre.'],

            // Second semester (matches the screenshot reference dates)
            ['Début du second semestre', '2026-02-02', null, 'period', '#10b981', 'ING-1 ING-2 ING-3 ING-4'],
            ['Fin de la première période du second semestre', '2026-03-14', null, 'period', '#3b82f6', 'ING-1 ING-2 ING-3 ING-4'],
            ['Vacances de Printemps', '2026-03-16', '2026-03-29', 'holiday', '#ec4899', null],
            ['Eid al Fitr', '2026-03-20', '2026-03-22', 'public_holiday', '#94a3b8', 'Jour férié.'],
            ['Semaine des DS et Examens — première période second semestre', '2026-03-30', '2026-04-04', 'exam', '#f59e0b', 'ING-1 ING-2 ING-3 ING-4'],
            ['Début de la 2ème période du second semestre', '2026-04-06', null, 'period', '#ef4444', 'ING-1 ING-2 ING-3 ING-4'],
            ['Fête des Martyrs', '2026-04-09', null, 'public_holiday', '#94a3b8', 'Jour férié.'],
            ['Fête du Travail', '2026-05-01', null, 'public_holiday', '#94a3b8', 'Jour férié.'],
            ['Eid al Adha', '2026-05-26', '2026-05-28', 'public_holiday', '#94a3b8', 'Jour férié.'],
            ['Examens du second semestre', '2026-06-08', '2026-06-20', 'exam', '#f59e0b', 'Examens finaux.'],
            ['Fin de l\'année universitaire', '2026-06-30', null, 'period', '#3b82f6', 'Clôture de l\'année 2025-2026.'],
        ];

        foreach ($events as [$title, $start, $end, $kind, $color, $desc]) {
            AcademicCalendarEvent::firstOrCreate(
                [
                    'academic_year_id' => $year->id,
                    'title' => $title,
                    'starts_on' => $start,
                ],
                [
                    'ends_on' => $end,
                    'kind' => $kind,
                    'color' => $color,
                    'description' => $desc,
                ],
            );
        }
    }
}
