<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SetClassGroupHeadTeacherRequest;
use App\Http\Requests\StoreClassGroupRequest;
use App\Http\Requests\SyncClassGroupSubjectsRequest;
use App\Http\Requests\UpdateClassGroupRequest;
use App\Http\Resources\ClassGroupResource;
use App\Http\Resources\CourseSessionResource;
use App\Http\Resources\StudentResource;
use App\Models\Absence;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClassGroupController extends Controller
{
    private const RELATIONS = ['department', 'specialty', 'academicYear', 'level', 'headTeacher', 'subjects'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = ClassGroup::query()->with(self::RELATIONS);

        foreach (['department_id', 'specialty_id', 'academic_year_id', 'level_id'] as $filter) {
            if ($request->filled($filter)) {
                $query->where($filter, $request->integer($filter));
            }
        }

        $groups = $query
            ->orderBy('academic_year_id')
            ->orderBy('name')
            ->paginate($perPage);

        return ClassGroupResource::collection($groups);
    }

    public function store(StoreClassGroupRequest $request): JsonResponse
    {
        $group = ClassGroup::create($request->validated())->load(self::RELATIONS);

        return (new ClassGroupResource($group))
            ->response()
            ->setStatusCode(201);
    }

    public function show(ClassGroup $classGroup): ClassGroupResource
    {
        return new ClassGroupResource($classGroup->load(self::RELATIONS));
    }

    public function update(UpdateClassGroupRequest $request, ClassGroup $classGroup): ClassGroupResource
    {
        $classGroup->update($request->validated());

        return new ClassGroupResource($classGroup->load(self::RELATIONS));
    }

    public function destroy(ClassGroup $classGroup): Response
    {
        // FKs to course_sessions, course_materials and assignments are
        // restrictOnDelete — turn the would-be DB error into a friendly 422.
        // Enrollments use nullOnDelete and don't block the operation.
        $sessionCount = $classGroup->courseSessions()->count();
        $materialCount = $classGroup->courseMaterials()->count();
        $assignmentCount = $classGroup->assignments()->count();

        if ($sessionCount + $materialCount + $assignmentCount > 0) {
            $reasons = [];
            if ($sessionCount > 0) {
                $reasons[] = "$sessionCount séance(s) de cours";
            }
            if ($materialCount > 0) {
                $reasons[] = "$materialCount support(s) de cours";
            }
            if ($assignmentCount > 0) {
                $reasons[] = "$assignmentCount devoir(s)";
            }

            throw ValidationException::withMessages([
                'class_group' => 'Impossible de supprimer ce groupe : '.implode(', ', $reasons)
                    .'. Détachez ou supprimez d\'abord ces éléments.',
            ]);
        }

        $classGroup->delete();

        return response()->noContent();
    }

    /**
     * List students enrolled in a class group. Admin/agent only — students
     * are scolarité turf. Optional `academic_year_id` filter narrows to a
     * specific year (Enrollment is historized — same student can appear in
     * multiple years).
     */
    public function students(Request $request, ClassGroup $classGroup): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $studentIdsQuery = $classGroup->enrollments()
            ->select('student_id');
        if ($request->filled('academic_year_id')) {
            $studentIdsQuery->where('academic_year_id', $request->integer('academic_year_id'));
        }

        $students = Student::query()
            ->with('user')
            ->whereIn('id', $studentIdsQuery)
            ->orderBy('student_number')
            ->paginate($perPage);

        return StudentResource::collection($students);
    }

    /**
     * Affecter (or clear) le titulaire enseignant de la classe. Admin only.
     */
    public function setHeadTeacher(SetClassGroupHeadTeacherRequest $request, ClassGroup $classGroup): ClassGroupResource
    {
        $classGroup->update(['head_teacher_id' => $request->validated()['teacher_id']]);

        return new ClassGroupResource($classGroup->load(self::RELATIONS));
    }

    /**
     * Replace the set of subjects taught to this class group. Idempotent (sync).
     * Admin only.
     */
    public function syncSubjects(SyncClassGroupSubjectsRequest $request, ClassGroup $classGroup): ClassGroupResource
    {
        $classGroup->subjects()->sync($request->validated()['subject_ids']);

        return new ClassGroupResource($classGroup->load(self::RELATIONS));
    }

    /**
     * Stream a UTF-8 CSV of every student enrolled in this class group.
     * Optional `academic_year_id` filter narrows to a specific year. Admin/agent only.
     */
    public function exportStudentsCsv(Request $request, ClassGroup $classGroup): StreamedResponse
    {
        $studentIdsQuery = $classGroup->enrollments()->select('student_id');
        if ($request->filled('academic_year_id')) {
            $studentIdsQuery->where('academic_year_id', $request->integer('academic_year_id'));
        }

        $students = Student::query()
            ->with('user')
            ->whereIn('id', $studentIdsQuery)
            ->orderBy('student_number')
            ->get();

        $filename = sprintf(
            'classe-%s-etudiants-%s.csv',
            preg_replace('/[^A-Za-z0-9._-]/', '_', $classGroup->name),
            now()->format('Y-m-d'),
        );

        return new StreamedResponse(function () use ($students) {
            $out = fopen('php://output', 'wb');
            // BOM so Excel opens UTF-8 correctly.
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'student_number', 'name', 'email', 'cin', 'birth_date', 'gender', 'phone', 'address',
            ], ',');
            foreach ($students as $student) {
                fputcsv($out, [
                    $student->student_number,
                    $student->user?->name ?? '',
                    $student->user?->email ?? '',
                    $student->cin ?? '',
                    $student->birth_date?->toDateString() ?? '',
                    $student->gender ?? '',
                    $student->phone ?? '',
                    $student->address ?? '',
                ], ',');
            }
            fclose($out);
        }, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    /**
     * Class-group monitoring dashboard for admin/agent: enrollment counts,
     * 30-day attendance rate, session counts and the next 5 upcoming sessions.
     */
    public function dashboard(ClassGroup $classGroup): JsonResponse
    {
        $studentsCount = Enrollment::query()
            ->where('class_group_id', $classGroup->id)
            ->distinct('student_id')
            ->count('student_id');

        $sessionsTotal = CourseSession::query()
            ->where('class_group_id', $classGroup->id)
            ->count();

        $sessionsAhead = CourseSession::query()
            ->where('class_group_id', $classGroup->id)
            ->whereDate('session_date', '>=', now()->toDateString())
            ->count();

        $sessions30dIds = CourseSession::query()
            ->where('class_group_id', $classGroup->id)
            ->whereDate('session_date', '>=', now()->subDays(30)->toDateString())
            ->whereDate('session_date', '<=', now()->toDateString())
            ->pluck('id');

        $marks = Absence::query()
            ->whereIn('course_session_id', $sessions30dIds)
            ->selectRaw('status, COUNT(*) as c')
            ->groupBy('status')
            ->pluck('c', 'status');

        $present = (int) ($marks['present'] ?? 0);
        $absent = (int) ($marks['absent'] ?? 0);
        $late = (int) ($marks['late'] ?? 0);
        $total = $present + $absent + $late;
        $attendanceRate = $total > 0 ? round((($present + $late) / $total) * 100, 1) : null;

        $nextSessions = CourseSession::query()
            ->where('class_group_id', $classGroup->id)
            ->whereDate('session_date', '>=', now()->toDateString())
            ->with(['subject', 'teacher'])
            ->orderBy('session_date')
            ->orderBy('start_time')
            ->limit(5)
            ->get();

        return response()->json([
            'data' => [
                'class_group' => new ClassGroupResource($classGroup->load(self::RELATIONS)),
                'students_count' => $studentsCount,
                'sessions_total' => $sessionsTotal,
                'sessions_ahead' => $sessionsAhead,
                'attendance_30d' => [
                    'present' => $present,
                    'absent' => $absent,
                    'late' => $late,
                    'total_marks' => $total,
                    'rate_percent' => $attendanceRate,
                    'sessions_in_window' => $sessions30dIds->count(),
                ],
                'next_sessions' => CourseSessionResource::collection($nextSessions),
            ],
        ]);
    }
}
