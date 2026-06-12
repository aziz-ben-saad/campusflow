<?php

namespace Database\Seeders;

use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;

class CourseSessionSeeder extends Seeder
{
    public function run(): void
    {
        $teachers = User::role('teacher')->get();
        if ($teachers->isEmpty()) {
            return;
        }

        $algo = Subject::where('code', 'ALGO101')->first();
        $math = Subject::where('code', 'MATH101')->first();
        $poo = Subject::where('code', 'POO201')->first();

        $l1Info = ClassGroup::where('name', 'L1-INFO-A')->first();
        $l2InfoGl = ClassGroup::where('name', 'L2-INFO-GL-A')->first();
        $l1Gc = ClassGroup::where('name', 'L1-GC-A')->first();

        $rows = [];

        $teacher0 = $teachers[0];
        $teacher1 = $teachers[count($teachers) > 1 ? 1 : 0];

        // Semaine type COMPLÈTE pour L1-INFO-A — la classe principale de démo (Imen y est inscrite).
        // Lundi à samedi de la semaine en cours, mix cours / TD / TP / examen, salles variées.
        // dayOffset = 0 pour lundi, 5 pour samedi (Carbon startOfWeek = Monday par défaut en FR).
        // Dimanche est laissé vide (réaliste — pas de cours).
        if ($algo && $math && $l1Info) {
            $monday = now()->startOfWeek()->toDateString();
            $weekTemplate = [
                // [jour-offset, subject, teacher, kind, start, end, room]
                // ─── Lundi : 3 séances ──────────────────────────────────────────
                [0, $algo, $teacher0, 'course', '08:30', '10:00', 'Salle A12'],
                [0, $math, $teacher1, 'td',     '10:15', '11:45', 'Salle B05'],
                [0, $algo, $teacher0, 'tp',     '14:00', '15:30', 'Salle TP-2'],
                // ─── Mardi : 3 séances ──────────────────────────────────────────
                [1, $math, $teacher1, 'course', '08:30', '10:00', 'Salle B05'],
                [1, $algo, $teacher0, 'course', '10:15', '11:45', 'Salle A12'],
                [1, $algo, $teacher0, 'td',     '14:00', '15:30', 'Salle A12'],
                // ─── Mercredi : 3 séances (matin libre l'après-midi blocs TP) ──
                [2, $algo, $teacher0, 'course', '08:30', '10:00', 'Salle A12'],
                [2, $math, $teacher1, 'tp',     '14:00', '15:30', 'Salle TP-1'],
                [2, $algo, $teacher0, 'tp',     '15:45', '17:15', 'Salle TP-2'],
                // ─── Jeudi : 3 séances ──────────────────────────────────────────
                [3, $math, $teacher1, 'course', '08:30', '10:00', 'Salle B05'],
                [3, $algo, $teacher0, 'td',     '10:15', '11:45', 'Salle A12'],
                [3, $math, $teacher1, 'tp',     '14:00', '15:30', 'Salle TP-1'],
                // ─── Vendredi : examen + 2 séances ──────────────────────────────
                [4, $algo, $teacher0, 'exam',   '09:00', '11:00', 'Amphi A'],
                [4, $math, $teacher1, 'td',     '11:15', '12:45', 'Salle B05'],
                [4, $math, $teacher1, 'course', '14:00', '15:30', 'Salle B05'],
                // ─── Samedi : 2 séances de rattrapage ───────────────────────────
                [5, $algo, $teacher0, 'course', '09:00', '10:30', 'Salle A12'],
                [5, $math, $teacher1, 'td',     '10:45', '12:15', 'Salle B05'],
                // ─── Dimanche : révision encadrée + TP rattrapage ───────────────
                [6, $algo, $teacher0, 'td',     '10:00', '12:00', 'Salle A12'],
                [6, $math, $teacher1, 'tp',     '14:00', '15:30', 'Salle TP-1'],
            ];
            foreach ($weekTemplate as [$dayOffset, $subject, $teacher, $kind, $start, $end, $room]) {
                $rows[] = [
                    'subject_id' => $subject->id,
                    'teacher_id' => $teacher->id,
                    'class_group_id' => $l1Info->id,
                    'kind' => $kind,
                    'session_date' => now()->parse($monday)->addDays($dayOffset)->toDateString(),
                    'start_time' => $start,
                    'end_time' => $end,
                    'room' => $room,
                ];
            }
        }

        // Semaine plus légère pour L2-INFO-GL-A (POO) — 5 séances réparties.
        if ($poo && $l2InfoGl) {
            $monday = now()->startOfWeek()->toDateString();
            foreach ([
                [0, 'course', '14:00', '15:30', 'Salle C03'],
                [1, 'course', '10:15', '11:45', 'Salle C03'],
                [2, 'tp',     '14:00', '15:30', 'Salle TP-3'],
                [3, 'td',     '10:15', '11:45', 'Salle C03'],
                [4, 'exam',   '09:00', '11:00', 'Amphi B'],
            ] as [$dayOffset, $kind, $start, $end, $room]) {
                $rows[] = [
                    'subject_id' => $poo->id,
                    'teacher_id' => $teacher0->id,
                    'class_group_id' => $l2InfoGl->id,
                    'kind' => $kind,
                    'session_date' => now()->parse($monday)->addDays($dayOffset)->toDateString(),
                    'start_time' => $start,
                    'end_time' => $end,
                    'room' => $room,
                ];
            }
        }

        // L1-GC-A — 4 séances réparties.
        if ($algo && $l1Gc) {
            $monday = now()->startOfWeek()->toDateString();
            foreach ([
                [0, 'course', '14:00', '15:30', 'Salle GC-1'],
                [1, 'td',     '14:00', '15:30', 'Salle GC-2'],
                [3, 'course', '08:30', '10:00', 'Salle GC-1'],
                [5, 'tp',     '09:00', '10:30', 'Salle TP-3'],
            ] as [$dayOffset, $kind, $start, $end, $room]) {
                $rows[] = [
                    'subject_id' => $algo->id,
                    'teacher_id' => $teacher1->id,
                    'class_group_id' => $l1Gc->id,
                    'kind' => $kind,
                    'session_date' => now()->parse($monday)->addDays($dayOffset)->toDateString(),
                    'start_time' => $start,
                    'end_time' => $end,
                    'room' => $room,
                ];
            }
        }

        // Past sessions — gives the absences dashboard realistic data after `migrate:fresh --seed`.
        // Each (group, subject) gets 4 weekly sessions over the last 4 weeks.
        $pastTemplates = [];
        if ($algo && $l1Info) $pastTemplates[] = ['subject' => $algo, 'group' => $l1Info, 'teacher' => $teachers[0], 'time' => ['08:30', '10:00'], 'room' => 'Salle A12'];
        if ($math && $l1Info) $pastTemplates[] = ['subject' => $math, 'group' => $l1Info, 'teacher' => $teachers[count($teachers) > 1 ? 1 : 0], 'time' => ['10:15', '11:45'], 'room' => 'Salle B05'];
        if ($poo && $l2InfoGl) $pastTemplates[] = ['subject' => $poo, 'group' => $l2InfoGl, 'teacher' => $teachers[0], 'time' => ['14:00', '15:30'], 'room' => 'Salle C03'];
        if ($algo && $l1Gc) $pastTemplates[] = ['subject' => $algo, 'group' => $l1Gc, 'teacher' => $teachers[count($teachers) > 1 ? 1 : 0], 'time' => ['08:30', '10:00'], 'room' => 'Salle GC-1'];

        foreach ($pastTemplates as $tpl) {
            for ($week = 1; $week <= 4; $week++) {
                $rows[] = [
                    'subject_id' => $tpl['subject']->id,
                    'teacher_id' => $tpl['teacher']->id,
                    'class_group_id' => $tpl['group']->id,
                    'kind' => 'course',
                    'session_date' => now()->subWeeks($week)->toDateString(),
                    'start_time' => $tpl['time'][0],
                    'end_time' => $tpl['time'][1],
                    'room' => $tpl['room'],
                ];
            }
        }

        // Replay the same week template on +1 and +2 weeks so the student schedule
        // page also shows data when the user clicks "next week" — pure demo
        // density, no domain logic. Examens are de-duped (1 exam = 1 week).
        $futureWeeks = [];
        foreach ($rows as $row) {
            for ($w = 1; $w <= 2; $w++) {
                $copy = $row;
                $copy['session_date'] = now()
                    ->parse($row['session_date'])
                    ->addWeeks($w)
                    ->toDateString();
                // Don't multiply exams — a single exam per matière is more realistic.
                if ($copy['kind'] === 'exam') {
                    continue;
                }
                $futureWeeks[] = $copy;
            }
        }
        $rows = array_merge($rows, $futureWeeks);

        // Re-runs: purge the demo window (current + next 2 weeks) for the demo class
        // groups so the canonical template (kind/room/teacher) is reflected. Past
        // weeks stay intact — they back the absences dashboard.
        $monday = now()->startOfWeek()->toDateString();
        $end = now()->endOfWeek()->addWeeks(2)->toDateString();
        $demoGroups = collect([$l1Info?->id, $l2InfoGl?->id, $l1Gc?->id])->filter()->all();
        if (! empty($demoGroups)) {
            CourseSession::whereIn('class_group_id', $demoGroups)
                ->whereBetween('session_date', [$monday, $end])
                ->delete();
        }

        foreach ($rows as $row) {
            CourseSession::firstOrCreate(
                [
                    'class_group_id' => $row['class_group_id'],
                    'session_date' => $row['session_date'],
                    'start_time' => $row['start_time'],
                ],
                $row,
            );
        }
    }
}
