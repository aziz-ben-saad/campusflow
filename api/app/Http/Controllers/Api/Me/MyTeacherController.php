<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassGroupResource;
use App\Http\Resources\CourseSessionResource;
use App\Http\Resources\SpecialtyResource;
use App\Http\Resources\SubjectResource;
use App\Http\Resources\UserResource;
use App\Models\ClassGroup;
use App\Models\CourseSession;
use App\Models\Specialty;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Teacher self-service "Mon dossier" — aggregates everything a teacher is
 * responsible for: profile, taught subjects, classes where they're titulaire,
 * specialties they head, and per-class statistics derived from CourseSessions.
 */
class MyTeacherController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();

        // 404 (not 403) for non-teachers — same shape as MyStudent for non-students.
        if (! $user->hasRole('teacher')) {
            abort(404, "Aucun dossier enseignant n'est associé à ce compte.");
        }

        // Subjects this user teaches (M:N, see decisions.md "subject↔teacher M:N").
        $subjects = $user->subjectsTaught()
            ->with(['department', 'level'])
            ->orderBy('code')
            ->get();

        // Classes where any of "my" subjects is part of the curriculum (subject_teacher ∩ class_group_subject).
        // De-duplicated and ordered by name. Each entry carries the subset of my subjects taught there.
        $teachingInClasses = ClassGroup::query()
            ->whereHas('subjects', fn ($q) => $q->whereIn('subjects.id', $subjects->pluck('id')))
            ->with(['department', 'specialty', 'academicYear', 'level', 'subjects' => function ($q) use ($subjects) {
                $q->whereIn('subjects.id', $subjects->pluck('id'));
            }])
            ->orderBy('name')
            ->get();

        // Class groups where this user is the titulaire (1:1, head_teacher_id).
        $headOfClasses = ClassGroup::query()
            ->where('head_teacher_id', $user->id)
            ->with(['department', 'specialty', 'academicYear', 'level'])
            ->orderBy('name')
            ->get();

        // Specialties where this user is the responsable.
        $headOfSpecialties = Specialty::query()
            ->where('head_teacher_id', $user->id)
            ->with('department')
            ->orderBy('name')
            ->get();

        // Quick KPIs from CourseSession.
        $sessionsAhead = CourseSession::query()
            ->where('teacher_id', $user->id)
            ->whereDate('session_date', '>=', now()->toDateString())
            ->count();
        $sessionsTotal = CourseSession::query()
            ->where('teacher_id', $user->id)
            ->count();

        // Next 3 upcoming sessions for context.
        $nextSessions = CourseSession::query()
            ->where('teacher_id', $user->id)
            ->whereDate('session_date', '>=', now()->toDateString())
            ->with(['subject', 'classGroup'])
            ->orderBy('session_date')
            ->orderBy('start_time')
            ->limit(3)
            ->get();

        return response()->json([
            'data' => [
                'user' => UserResource::make($user),
                'subjects' => SubjectResource::collection($subjects),
                'head_of_classes' => ClassGroupResource::collection($headOfClasses),
                'head_of_specialties' => SpecialtyResource::collection($headOfSpecialties),
                'teaching_in_classes' => ClassGroupResource::collection($teachingInClasses),
                'stats' => [
                    'subjects_count' => $subjects->count(),
                    'classes_headed_count' => $headOfClasses->count(),
                    'specialties_headed_count' => $headOfSpecialties->count(),
                    'teaching_classes_count' => $teachingInClasses->count(),
                    'sessions_ahead' => $sessionsAhead,
                    'sessions_total' => $sessionsTotal,
                ],
                'next_sessions' => CourseSessionResource::collection($nextSessions),
            ],
        ]);
    }
}
