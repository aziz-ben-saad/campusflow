<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BulkGradeRequest;
use App\Http\Requests\StoreAssignmentRequest;
use App\Http\Requests\UpdateAssignmentRequest;
use App\Http\Resources\AssignmentResource;
use App\Http\Resources\GradeResource;
use App\Http\Resources\StudentResource;
use App\Models\Assignment;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Student;
use App\Models\User;
use App\Notifications\AssignmentAcceptedNotification;
use App\Notifications\AssignmentPublishedNotification;
use App\Notifications\AssignmentRejectedNotification;
use App\Notifications\GradeReceivedNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class AssignmentController extends Controller
{
    private const RELATIONS_LIST = ['subject', 'classGroup', 'teacher'];
    private const RELATIONS_SHOW = ['subject', 'classGroup', 'teacher', 'grades.student.user'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $user = $request->user();

        $query = Assignment::query()->with(self::RELATIONS_LIST)->withCount('grades');

        if ($user->hasRole('teacher') && ! $user->hasAnyRole(['admin', 'agent'])) {
            $query->where('teacher_id', $user->id);
        }

        if ($request->filled('subject_id')) {
            $query->where('subject_id', $request->integer('subject_id'));
        }
        if ($request->filled('class_group_id')) {
            $query->where('class_group_id', $request->integer('class_group_id'));
        }
        if ($request->filled('teacher_id') && $user->hasAnyRole(['admin', 'agent'])) {
            $query->where('teacher_id', $request->integer('teacher_id'));
        }
        if ($request->filled('status') && in_array($request->input('status'), Assignment::STATUSES, true)) {
            $query->where('status', $request->input('status'));
        }
        // Exam-paper inbox filters — admin uses these to triage what's waiting to be printed.
        if ($request->filled('exam_paper') && $user->hasRole('admin')) {
            $filter = $request->input('exam_paper');
            if ($filter === 'pending') {
                $query->whereNotNull('exam_paper_uploaded_at')->whereNull('exam_paper_printed_at');
            } elseif ($filter === 'printed') {
                $query->whereNotNull('exam_paper_printed_at');
            } elseif ($filter === 'any') {
                $query->whereNotNull('exam_paper_uploaded_at');
            }
        }

        $query->orderByDesc('due_date')->orderByDesc('id');

        return AssignmentResource::collection($query->paginate($perPage));
    }

    public function show(Request $request, Assignment $assignment): JsonResponse
    {
        $this->ensureCanView($request, $assignment);

        $assignment->load(self::RELATIONS_SHOW);

        // Build a roster: every student enrolled in the assignment's class group + their grade if any.
        $students = Student::query()
            ->whereHas('enrollments', fn ($q) => $q->where('class_group_id', $assignment->class_group_id))
            ->with('user')
            ->get()
            ->sortBy(fn (Student $s) => $s->user?->name ?? '')
            ->values();

        $gradesByStudent = Grade::query()
            ->where('assignment_id', $assignment->id)
            ->whereIn('student_id', $students->pluck('id'))
            ->get()
            ->keyBy('student_id');

        $roster = $students->map(fn (Student $s) => [
            'student' => StudentResource::make($s),
            'grade' => $gradesByStudent->get($s->id) ? GradeResource::make($gradesByStudent->get($s->id)) : null,
        ]);

        return response()->json([
            'data' => array_merge(
                AssignmentResource::make($assignment)->toArray($request),
                ['roster' => $roster],
            ),
        ]);
    }

    public function store(StoreAssignmentRequest $request): JsonResponse
    {
        $payload = $request->validated();
        // Teacher-authored devoirs always start as draft; admin/agent may seed
        // any status but default to draft if not provided.
        $payload['status'] = 'draft';

        $assignment = Assignment::create($payload);

        return (new AssignmentResource($assignment->load(self::RELATIONS_LIST)))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateAssignmentRequest $request, Assignment $assignment): AssignmentResource
    {
        $this->ensureCanManage($request, $assignment);
        $this->ensureMutableForActor($request, $assignment);
        $assignment->update($request->validated());

        return new AssignmentResource($assignment->load(self::RELATIONS_LIST));
    }

    public function destroy(Request $request, Assignment $assignment): Response
    {
        $this->ensureCanManage($request, $assignment);
        $this->ensureMutableForActor($request, $assignment);
        $assignment->delete();

        return response()->noContent();
    }

    /**
     * Teacher action: lock the draft and forward to scolarité.
     *  draft → submitted. No notification is dispatched here — only on publish.
     * Resubmitting clears any prior rejection_note since the teacher has now
     * presumably addressed the feedback.
     */
    public function submit(Request $request, Assignment $assignment): AssignmentResource
    {
        $this->ensureCanManage($request, $assignment);

        if ($assignment->status !== 'draft') {
            throw ValidationException::withMessages([
                'status' => 'Seuls les brouillons peuvent être soumis à la scolarité.',
            ]);
        }

        $assignment->update(['status' => 'submitted', 'rejection_note' => null]);

        return new AssignmentResource($assignment->load(self::RELATIONS_LIST));
    }

    /**
     * Admin/agent action — refuse the submitted devoir and send it back to the
     * teacher in 'draft' state with an optional explanatory note. The teacher
     * is notified so they can revise and resubmit. Allowed only on 'submitted'
     * — refusing a draft or already-published devoir is meaningless.
     */
    public function reject(Request $request, Assignment $assignment): AssignmentResource
    {
        $request->validate([
            'note' => ['nullable', 'string', 'max:2000'],
        ]);

        if ($assignment->status !== 'submitted') {
            throw ValidationException::withMessages([
                'status' => 'Seuls les devoirs en attente de validation peuvent être refusés.',
            ]);
        }

        $note = $request->input('note');
        $assignment->update([
            'status' => 'draft',
            'rejection_note' => $note,
        ]);

        // Notify the teacher who submitted the devoir.
        $teacher = $assignment->teacher; // belongsTo User
        if ($teacher) {
            Notification::send($teacher, new AssignmentRejectedNotification($assignment, $note));
        }

        return new AssignmentResource($assignment->load(self::RELATIONS_LIST));
    }

    /**
     * Bulk upsert grades. Idempotent on (assignment_id, student_id).
     * Only the assignment's teacher (or admin/agent) can write.
     * Students must be enrolled in the assignment's class group.
     */
    public function bulkGrade(BulkGradeRequest $request, Assignment $assignment): JsonResponse
    {
        $this->ensureCanManage($request, $assignment);
        $this->ensureMutableForActor($request, $assignment);

        // Cap each score by the assignment's max_score (server-side guard).
        $studentIds = collect($request->input('grades'))->pluck('student_id')->unique();
        $enrolledIds = Enrollment::query()
            ->where('class_group_id', $assignment->class_group_id)
            ->whereIn('student_id', $studentIds)
            ->pluck('student_id')
            ->all();
        $enrolledSet = array_flip($enrolledIds);

        $userId = $request->user()->id;
        $maxScore = (float) $assignment->max_score;

        // Snapshot prior scores per student so we only notify on a real change
        // (and only when the assignment is already published — drafts stay silent).
        $priorScores = Grade::query()
            ->where('assignment_id', $assignment->id)
            ->whereIn('student_id', $studentIds)
            ->pluck('score', 'student_id');

        $savedGrades = collect();

        DB::transaction(function () use ($request, $assignment, $enrolledSet, $maxScore, $userId, &$savedGrades) {
            foreach ($request->input('grades') as $entry) {
                $studentId = (int) $entry['student_id'];
                if (! isset($enrolledSet[$studentId])) {
                    throw ValidationException::withMessages([
                        'grades' => "L'étudiant $studentId n'est pas dans le groupe de ce devoir.",
                    ]);
                }
                $score = $entry['score'] ?? null;
                if ($score !== null && (float) $score > $maxScore) {
                    throw ValidationException::withMessages([
                        'grades' => "La note dépasse le maximum ($maxScore).",
                    ]);
                }
                $grade = Grade::updateOrCreate(
                    ['assignment_id' => $assignment->id, 'student_id' => $studentId],
                    [
                        'score' => $score,
                        'comment' => $entry['comment'] ?? null,
                        'graded_by' => $userId,
                        'graded_at' => now(),
                    ],
                );
                $savedGrades->push($grade);
            }
        });

        // Notify on a *real* score change for *published* assignments only.
        if ($assignment->published_at !== null && $assignment->published_at->lessThanOrEqualTo(now())) {
            $this->notifyGradeChanges($assignment, $savedGrades, $priorScores);
        }

        return response()->json([
            'data' => [
                'processed' => count($request->input('grades')),
            ],
        ]);
    }

    /**
     * For each saved grade whose score changed (including null → value),
     * notify the related student. Database channel only.
     *
     * @param  \Illuminate\Support\Collection<int, Grade>  $saved
     * @param  \Illuminate\Support\Collection<int, mixed>  $priorScores  prior score keyed by student_id (string|null)
     */
    private function notifyGradeChanges(Assignment $assignment, $saved, $priorScores): void
    {
        foreach ($saved as $grade) {
            $newScore = $grade->score;
            $oldScore = $priorScores[$grade->student_id] ?? null;

            // Compare as nullable-strings to avoid float-precision noise.
            $oldKey = $oldScore !== null ? (string) $oldScore : null;
            $newKey = $newScore !== null ? (string) $newScore : null;
            if ($oldKey === $newKey) {
                continue;
            }
            if ($newScore === null) {
                continue; // clearing a grade is not a "you got a note" event.
            }

            $studentUser = optional(Student::with('user')->find($grade->student_id))->user;
            if ($studentUser !== null) {
                Notification::send($studentUser, new GradeReceivedNotification($grade, $assignment));
            }
        }
    }

    /**
     * Admin/agent action — publish the assignment to the class. Notifications
     * fire only on the not-yet-published → published transition:
     *  - one AssignmentPublishedNotification per enrolled student
     *  - one GradeReceivedNotification per student who already has a recorded score
     *
     * `unpublish=true` reverses the publication (clears `published_at`, status → draft);
     * silent (no notifications), used for emergency rollback.
     */
    public function publish(Request $request, Assignment $assignment): AssignmentResource
    {
        $this->ensureCanManage($request, $assignment);

        $wasPublished = $assignment->published_at !== null;
        $unpublish = (bool) $request->input('unpublish', false);

        if ($unpublish) {
            $assignment->update(['published_at' => null, 'status' => 'draft']);

            return new AssignmentResource($assignment->load(self::RELATIONS_LIST));
        }

        $assignment->update(['published_at' => now(), 'status' => 'published']);

        if (! $wasPublished) {
            $this->notifyPublished($assignment);
            $this->notifyAllExistingGrades($assignment);
            // Notify the teacher of the publication unless they're the one
            // performing the action (admin who's also the assigned teacher).
            $this->notifyTeacherAccepted($assignment, $request->user()?->id);
        }

        return new AssignmentResource($assignment->load(self::RELATIONS_LIST));
    }

    /**
     * Tell the teacher their devoir has been published. Skipped silently if
     * the actor is the teacher themselves (no point notifying yourself).
     */
    private function notifyTeacherAccepted(Assignment $assignment, ?int $actorId): void
    {
        $teacher = $assignment->teacher;
        if ($teacher && $teacher->id !== $actorId) {
            Notification::send($teacher, new AssignmentAcceptedNotification($assignment));
        }
    }

    /**
     * Send a per-student GradeReceivedNotification for every grade already
     * recorded on this assignment. Called once on the publish transition so
     * each student gets a personalized "you got X/Y" notification at the same
     * moment the class learns the assignment is published.
     */
    private function notifyAllExistingGrades(Assignment $assignment): void
    {
        $grades = Grade::query()
            ->where('assignment_id', $assignment->id)
            ->whereNotNull('score')
            ->get();

        if ($grades->isEmpty()) {
            return;
        }

        $studentUsers = Student::query()
            ->whereIn('id', $grades->pluck('student_id'))
            ->with('user')
            ->get()
            ->keyBy('id');

        foreach ($grades as $grade) {
            $studentUser = $studentUsers->get($grade->student_id)?->user;
            if ($studentUser !== null) {
                Notification::send($studentUser, new GradeReceivedNotification($grade, $assignment));
            }
        }
    }

    /**
     * Send the assignment-published notification to every student enrolled
     * in the assignment's class group. Database channel only.
     */
    private function notifyPublished(Assignment $assignment): void
    {
        $studentUserIds = Enrollment::query()
            ->where('class_group_id', $assignment->class_group_id)
            ->join('students', 'enrollments.student_id', '=', 'students.id')
            ->pluck('students.user_id')
            ->unique()
            ->filter();

        if ($studentUserIds->isEmpty()) {
            return;
        }

        $recipients = User::query()->whereIn('id', $studentUserIds)->get();
        Notification::send($recipients, new AssignmentPublishedNotification($assignment));
    }

    private function ensureCanManage(Request $request, Assignment $assignment): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        abort_unless(
            $user->hasRole('teacher') && $user->id === $assignment->teacher_id,
            403,
            'Vous ne pouvez gérer que vos propres devoirs.',
        );
    }

    /**
     * Teachers may only edit / re-grade / delete a devoir while it's still in
     * draft. Once they've submitted to scolarité (or scolarité has published),
     * the row is frozen for them. Admin/agent retain full control.
     */
    private function ensureMutableForActor(Request $request, Assignment $assignment): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        if ($assignment->status !== 'draft') {
            throw ValidationException::withMessages([
                'status' => "Ce devoir n'est plus modifiable — il a déjà été soumis à la scolarité.",
            ]);
        }
    }

    private function ensureCanView(Request $request, Assignment $assignment): void
    {
        $user = $request->user();
        if ($user->hasAnyRole(['admin', 'agent'])) {
            return;
        }
        if ($user->hasRole('teacher') && $user->id === $assignment->teacher_id) {
            return;
        }
        // Student: only if assignment is published AND they're enrolled in the group.
        if ($assignment->published_at === null) {
            abort(403);
        }
        $student = Student::query()->where('user_id', $user->id)->first();
        if ($student !== null) {
            $enrolled = Enrollment::query()
                ->where('student_id', $student->id)
                ->where('class_group_id', $assignment->class_group_id)
                ->exists();
            if ($enrolled) {
                return;
            }
        }
        abort(403);
    }
}
