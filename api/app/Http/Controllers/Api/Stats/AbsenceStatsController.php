<?php

namespace App\Http\Controllers\Api\Stats;

use App\Http\Controllers\Controller;
use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\Student;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AbsenceStatsController extends Controller
{
    private const ALLOWED_BREAKDOWNS = ['group', 'student', 'subject'];

    public function __invoke(Request $request): JsonResponse
    {
        $request->validate([
            'class_group_id' => ['nullable', 'integer', 'exists:class_groups,id'],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'subject_id' => ['nullable', 'integer', 'exists:subjects,id'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'breakdown' => ['nullable', 'string', 'in:group,student,subject'],
        ]);

        $filters = [
            'class_group_id' => $request->integer('class_group_id') ?: null,
            'student_id' => $request->integer('student_id') ?: null,
            'subject_id' => $request->integer('subject_id') ?: null,
            'from' => $request->input('from'),
            'to' => $request->input('to'),
            'breakdown' => $request->input('breakdown'),
        ];

        $cacheKey = 'stats.absences.' . md5(json_encode($filters));

        // CLAUDE.md anti-drift: stats endpoints cache >= 5 min.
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

    /** @return array{present:int,absent:int,late:int,total_marks:int,attendance_rate:float,absence_rate:float} */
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
            'attendance_rate' => $total > 0 ? round(($present + $late) / $total, 4) : 0.0,
            'absence_rate' => $total > 0 ? round($absent / $total, 4) : 0.0,
        ];
    }

    /** @return array<int, array<string,mixed>> */
    private function computeBreakdown(array $filters): array
    {
        $breakdown = $filters['breakdown'];

        return match ($breakdown) {
            'group' => $this->breakdownByGroup($filters),
            'student' => $this->breakdownByStudent($filters),
            'subject' => $this->breakdownBySubject($filters),
        };
    }

    /** @return \Illuminate\Database\Eloquent\Builder<Absence> */
    private function baseQuery(array $filters)
    {
        $query = Absence::query()
            ->join('course_sessions', 'absences.course_session_id', '=', 'course_sessions.id');

        if ($filters['class_group_id']) {
            $query->where('course_sessions.class_group_id', $filters['class_group_id']);
        }
        if ($filters['student_id']) {
            $query->where('absences.student_id', $filters['student_id']);
        }
        if ($filters['subject_id']) {
            $query->where('course_sessions.subject_id', $filters['subject_id']);
        }
        if ($filters['from']) {
            $query->whereDate('course_sessions.session_date', '>=', $filters['from']);
        }
        if ($filters['to']) {
            $query->whereDate('course_sessions.session_date', '<=', $filters['to']);
        }

        return $query;
    }

    private function breakdownByGroup(array $filters): array
    {
        $rows = $this->baseQuery($filters)
            ->select('course_sessions.class_group_id as key_id', 'absences.status', DB::raw('COUNT(*) as c'))
            ->groupBy('course_sessions.class_group_id', 'absences.status')
            ->get();

        return $this->shapeBreakdown(
            $rows,
            ClassGroup::query()
                ->whereIn('id', $rows->pluck('key_id')->unique())
                ->pluck('name', 'id')
                ->all(),
        );
    }

    private function breakdownByStudent(array $filters): array
    {
        $rows = $this->baseQuery($filters)
            ->select('absences.student_id as key_id', 'absences.status', DB::raw('COUNT(*) as c'))
            ->groupBy('absences.student_id', 'absences.status')
            ->get();

        $labels = Student::query()
            ->whereIn('id', $rows->pluck('key_id')->unique())
            ->with('user:id,name')
            ->get()
            ->mapWithKeys(fn ($s) => [$s->id => $s->user?->name ?? "Student #{$s->id}"])
            ->all();

        return $this->shapeBreakdown($rows, $labels);
    }

    private function breakdownBySubject(array $filters): array
    {
        $rows = $this->baseQuery($filters)
            ->select('course_sessions.subject_id as key_id', 'absences.status', DB::raw('COUNT(*) as c'))
            ->groupBy('course_sessions.subject_id', 'absences.status')
            ->get();

        return $this->shapeBreakdown(
            $rows,
            Subject::query()
                ->whereIn('id', $rows->pluck('key_id')->unique())
                ->pluck('name', 'id')
                ->all(),
        );
    }

    /**
     * @param  \Illuminate\Support\Collection<int,object>  $rows  rows shaped {key_id, status, c}
     * @param  array<int,string>  $labels
     */
    private function shapeBreakdown($rows, array $labels): array
    {
        $grouped = $rows->groupBy('key_id');
        $items = [];

        foreach ($grouped as $keyId => $bucket) {
            $byStatus = $bucket->mapWithKeys(fn ($r) => [$r->status => (int) $r->c]);
            $present = $byStatus['present'] ?? 0;
            $absent = $byStatus['absent'] ?? 0;
            $late = $byStatus['late'] ?? 0;
            $total = $present + $absent + $late;
            $items[] = [
                'key' => (int) $keyId,
                'label' => $labels[$keyId] ?? "#{$keyId}",
                'present' => $present,
                'absent' => $absent,
                'late' => $late,
                'total_marks' => $total,
                'attendance_rate' => $total > 0 ? round(($present + $late) / $total, 4) : 0.0,
                'absence_rate' => $total > 0 ? round($absent / $total, 4) : 0.0,
            ];
        }

        // Sort by absence_rate descending (worst attendance first — that's what staff care about).
        usort($items, fn ($a, $b) => $b['absence_rate'] <=> $a['absence_rate']);

        return $items;
    }
}
