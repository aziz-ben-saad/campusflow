<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\Grade;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Student-facing bulletin: aggregates all published grades into a printable
 * structure. Returns JSON; the SPA renders an HTML page that the user
 * print-to-PDF via the browser (no extra PHP dependency).
 */
class MyBulletinController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $student = Student::query()
            ->with(['user', 'enrollments.academicYear', 'enrollments.department', 'enrollments.specialty', 'enrollments.level', 'enrollments.classGroup'])
            ->where('user_id', $request->user()->id)
            ->first();

        if ($student === null) {
            abort(404, 'Aucun dossier étudiant.');
        }

        // Latest enrollment is the "current" one for the bulletin header.
        $currentEnrollment = $student->enrollments
            ->sortByDesc(fn ($e) => $e->academicYear?->name ?? '')
            ->first();

        $grades = Grade::query()
            ->where('student_id', $student->id)
            ->whereHas('assignment', fn ($q) => $q->whereNotNull('published_at'))
            ->with(['assignment.subject', 'assignment.teacher'])
            ->orderBy('graded_at')
            ->get();

        // Group grades by subject; compute per-subject average + global average.
        $bySubject = [];
        foreach ($grades as $g) {
            $subjectId = $g->assignment->subject_id ?? 0;
            $subjectName = $g->assignment->subject->name ?? '—';
            if (! isset($bySubject[$subjectId])) {
                $bySubject[$subjectId] = [
                    'subject_id' => $subjectId,
                    'subject_name' => $subjectName,
                    'subject_code' => $g->assignment->subject->code ?? null,
                    'grades' => [],
                ];
            }
            $bySubject[$subjectId]['grades'][] = [
                'id' => $g->id,
                'title' => $g->assignment->title,
                'type' => $g->assignment->type,
                'max_score' => $g->assignment->max_score,
                'score' => $g->score,
                'comment' => $g->comment,
                'teacher_name' => $g->assignment->teacher->name ?? null,
                'graded_at' => $g->graded_at,
            ];
        }

        // Compute averages.
        $subjectsList = [];
        $globalSum = 0;
        $globalCount = 0;
        foreach ($bySubject as $entry) {
            $scored = array_filter($entry['grades'], fn ($g) => $g['score'] !== null);
            if (count($scored) > 0) {
                $sum = array_sum(array_column($scored, 'score'));
                $maxSum = array_sum(array_column($scored, 'max_score'));
                $entry['average'] = round($sum / count($scored), 2);
                // Average normalized to /20 scale for global comparability.
                $entry['average_on_20'] = $maxSum > 0
                    ? round(($sum / $maxSum) * 20, 2)
                    : null;
                $globalSum += $entry['average_on_20'] ?? 0;
                $globalCount++;
            } else {
                $entry['average'] = null;
                $entry['average_on_20'] = null;
            }
            $subjectsList[] = $entry;
        }

        // Sort by subject name for stable output.
        usort($subjectsList, fn ($a, $b) => strcmp($a['subject_name'], $b['subject_name']));

        $globalAverage = $globalCount > 0 ? round($globalSum / $globalCount, 2) : null;

        return response()->json([
            'data' => [
                'student' => [
                    'id' => $student->id,
                    'student_number' => $student->student_number,
                    'cin' => $student->cin,
                    'name' => $student->user?->name,
                    'email' => $student->user?->email,
                    'birth_date' => $student->birth_date?->toDateString(),
                    'birth_place' => $student->birth_place,
                ],
                'enrollment' => $currentEnrollment ? [
                    'academic_year' => $currentEnrollment->academicYear?->name,
                    'department' => $currentEnrollment->department?->name,
                    'specialty' => $currentEnrollment->specialty?->name,
                    'level' => $currentEnrollment->level?->name,
                    'class_group' => $currentEnrollment->classGroup?->name,
                ] : null,
                'subjects' => $subjectsList,
                'global_average_on_20' => $globalAverage,
                'generated_at' => now()->toIso8601String(),
            ],
        ]);
    }
}
