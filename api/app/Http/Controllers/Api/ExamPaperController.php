<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UploadExamPaperRequest;
use App\Http\Resources\AssignmentResource;
use App\Models\Assignment;
use App\Models\User;
use App\Notifications\ExamPaperUploadedNotification;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Exam-paper workflow:
 *   - teacher uploads the PDF of the exam (le sujet) → notifies admin(s).
 *   - admin downloads, prints physical copies, marks as printed.
 *   - either side may delete (replace) the upload before it has been printed.
 *
 * Restricted to assignments of type `examen` or `devoir` (server-side guard).
 */
class ExamPaperController extends Controller
{
    private const ALLOWED_TYPES = ['examen', 'devoir'];

    public function upload(UploadExamPaperRequest $request, Assignment $assignment): AssignmentResource
    {
        $this->ensureCanUpload($request, $assignment);
        $this->ensureTypeAllowed($assignment);

        // Replace any prior file so the disk doesn't accumulate orphans.
        if ($assignment->exam_paper_path && Storage::disk('local')->exists($assignment->exam_paper_path)) {
            Storage::disk('local')->delete($assignment->exam_paper_path);
        }

        $file = $request->file('file');
        $stored = $file->store("exam-papers/{$assignment->id}", 'local');

        $assignment->update([
            'exam_paper_path' => $stored,
            'exam_paper_original_filename' => $file->getClientOriginalName(),
            'exam_paper_uploaded_at' => now(),
            // Re-uploading after a print marks resets the printed flag — admin
            // probably needs to re-print.
            'exam_paper_printed_at' => null,
        ]);

        $this->notifyAdmins($assignment, $request->user());

        return new AssignmentResource($assignment->fresh()->load(['subject', 'classGroup', 'teacher']));
    }

    public function download(Request $request, Assignment $assignment): StreamedResponse
    {
        $this->ensureCanDownload($request, $assignment);

        if ($assignment->exam_paper_path === null) {
            abort(404, 'Aucun sujet téléversé pour ce devoir.');
        }
        abort_unless(Storage::disk('local')->exists($assignment->exam_paper_path), 404);

        return Storage::disk('local')->download(
            $assignment->exam_paper_path,
            $assignment->exam_paper_original_filename ?? basename($assignment->exam_paper_path),
        );
    }

    /**
     * Admin-only — flag that the physical copies have been printed and are ready
     * for distribution on exam day.
     */
    public function markPrinted(Request $request, Assignment $assignment): AssignmentResource
    {
        if ($assignment->exam_paper_path === null) {
            throw ValidationException::withMessages([
                'exam_paper' => "Aucun sujet n'a été téléversé pour ce devoir.",
            ]);
        }

        $assignment->update(['exam_paper_printed_at' => now()]);

        return new AssignmentResource($assignment->fresh()->load(['subject', 'classGroup', 'teacher']));
    }

    /**
     * Remove the uploaded file. Allowed for the uploader (teacher) or admin,
     * and only while the paper has NOT yet been marked as printed.
     */
    public function destroy(Request $request, Assignment $assignment): Response
    {
        $this->ensureCanUpload($request, $assignment);

        if ($assignment->exam_paper_path === null) {
            return response()->noContent();
        }

        if ($assignment->exam_paper_printed_at !== null && ! $request->user()->hasRole('admin')) {
            throw ValidationException::withMessages([
                'exam_paper' => 'Le sujet a déjà été imprimé — seul l\'admin peut le retirer.',
            ]);
        }

        if (Storage::disk('local')->exists($assignment->exam_paper_path)) {
            Storage::disk('local')->delete($assignment->exam_paper_path);
        }

        $assignment->update([
            'exam_paper_path' => null,
            'exam_paper_original_filename' => null,
            'exam_paper_uploaded_at' => null,
            'exam_paper_printed_at' => null,
        ]);

        return response()->noContent();
    }

    private function ensureTypeAllowed(Assignment $assignment): void
    {
        if (! in_array($assignment->type, self::ALLOWED_TYPES, true)) {
            throw ValidationException::withMessages([
                'type' => "Le téléversement du sujet n'est autorisé que pour les examens et devoirs.",
            ]);
        }
    }

    /** Upload + delete: admin OR the assignment's owning teacher. */
    private function ensureCanUpload(Request $request, Assignment $assignment): void
    {
        $user = $request->user();
        if ($user->hasRole('admin')) {
            return;
        }
        abort_unless(
            $user->hasRole('teacher') && $user->id === $assignment->teacher_id,
            403,
            'Vous ne pouvez gérer le sujet que pour vos propres devoirs.',
        );
    }

    /** Download: admin OR the assignment's owning teacher (the uploader). */
    private function ensureCanDownload(Request $request, Assignment $assignment): void
    {
        $user = $request->user();
        if ($user->hasRole('admin')) {
            return;
        }
        abort_unless(
            $user->hasRole('teacher') && $user->id === $assignment->teacher_id,
            403,
        );
    }

    /** Fan-out to all admin users (skip the actor — admins uploading don't need to ping themselves). */
    private function notifyAdmins(Assignment $assignment, User $actor): void
    {
        $admins = User::role('admin')->where('id', '!=', $actor->id)->get();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new ExamPaperUploadedNotification($assignment));
        }
    }
}
