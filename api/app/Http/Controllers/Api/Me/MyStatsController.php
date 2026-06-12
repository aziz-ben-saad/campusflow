<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\Absence;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Personal absence stats for the authed student. Same shape as `AbsenceStatsController`
 * but the student_id is locked to `auth->student->id` (no cross-student access).
 *
 * CLAUDE.md anti-drift: stats endpoints cache >= 5 min.
 */
class MyStatsController extends Controller
{
    public function absences(Request $request): JsonResponse
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'breakdown' => ['nullable', 'string', 'in:subject,month'],
        ]);

        $student = $request->user()->student;
        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        $filters = [
            'student_id' => $student->id,
            'from' => $request->input('from'),
            'to' => $request->input('to'),
            'breakdown' => $request->input('breakdown'),
        ];

        $cacheKey = 'me.stats.absences.' . md5(json_encode($filters));

        $payload = Cache::remember($cacheKey, now()->addMinutes(5), function () use ($filters) {
            return [
                'filters' => $filters,
                'totals' => $this->computeTotals($filters),
                'breakdown' => $filters['breakdown']
                    ? $this->computeBreakdown($filters)
                    : null,
                'computed_at' => now()->toIso8601String(),
            ];
        });

        return response()->json(['data' => $payload]);
    }

    private function computeTotals(array $filters): array
    {
        $rows = $this->baseQuery($filters)
            ->select('absences.status', DB::raw('COUNT(*) as c'))
            ->groupBy('absences.status')
            ->pluck('c', 'absences.status');

        $present = (int) ($rows['present'] ?? 0);
        $absent = (int) ($rows['absent'] ?? 0);
        $late = (int) ($rows['late'] ?? 0);
        $total = $present + $absent + $late;

        return [
            'present' => $present,
            'absent' => $absent,
            'late' => $late,
            'total_marks' => $total,
            'attendance_rate' => $total > 0 ? round(($present + $late) / $total, 4) : null,
            'absence_rate' => $total > 0 ? round($absent / $total, 4) : null,
        ];
    }

    private function computeBreakdown(array $filters): array
    {
        return match ($filters['breakdown']) {
            'subject' => $this->breakdownBySubject($filters),
            'month' => $this->breakdownByMonth($filters),
        };
    }

    private function baseQuery(array $filters)
    {
        $query = Absence::query()
            ->join('course_sessions', 'absences.course_session_id', '=', 'course_sessions.id')
            ->where('absences.student_id', $filters['student_id']);

        if ($filters['from']) {
            $query->whereDate('course_sessions.session_date', '>=', $filters['from']);
        }
        if ($filters['to']) {
            $query->whereDate('course_sessions.session_date', '<=', $filters['to']);
        }

        return $query;
    }

    private function breakdownBySubject(array $filters): array
    {
        $rows = $this->baseQuery($filters)
            ->select('course_sessions.subject_id as key_id', 'absences.status', DB::raw('COUNT(*) as c'))
            ->groupBy('course_sessions.subject_id', 'absences.status')
            ->get();

        $labels = Subject::query()
            ->whereIn('id', $rows->pluck('key_id')->unique())
            ->pluck('name', 'id')
            ->all();

        return $this->shape($rows, fn ($id) => $labels[$id] ?? "Subject #{$id}");
    }

    private function breakdownByMonth(array $filters): array
    {
        // Portable across MySQL + SQLite via strftime in test, DATE_FORMAT in MySQL.
        // Use the date string itself: YYYY-MM is the first 7 chars of session_date.
        $rows = $this->baseQuery($filters)
            ->select(
                DB::raw("substr(course_sessions.session_date, 1, 7) as key_id"),
                'absences.status',
                DB::raw('COUNT(*) as c'),
            )
            ->groupBy(DB::raw("substr(course_sessions.session_date, 1, 7)"), 'absences.status')
            ->get();

        return $this->shape($rows, fn ($id) => $id);
    }

    private function shape($rows, \Closure $labelOf): array
    {
        $grouped = $rows->groupBy('key_id');
        $items = [];
        foreach ($grouped as $keyId => $bucket) {
            $by = $bucket->mapWithKeys(fn ($r) => [$r->status => (int) $r->c]);
            $present = $by['present'] ?? 0;
            $absent = $by['absent'] ?? 0;
            $late = $by['late'] ?? 0;
            $total = $present + $absent + $late;
            $items[] = [
                'key' => $keyId,
                'label' => $labelOf($keyId),
                'present' => $present,
                'absent' => $absent,
                'late' => $late,
                'total_marks' => $total,
                'attendance_rate' => $total > 0 ? round(($present + $late) / $total, 4) : 0.0,
                'absence_rate' => $total > 0 ? round($absent / $total, 4) : 0.0,
            ];
        }

        // For 'month' breakdown, sort chronologically (key is YYYY-MM string).
        // For 'subject', sort by absence_rate desc (worst-attended first).
        usort($items, fn ($a, $b) => is_string($a['key']) && str_contains($a['key'], '-')
            ? strcmp($a['key'], $b['key'])
            : $b['absence_rate'] <=> $a['absence_rate']);

        return $items;
    }
}
