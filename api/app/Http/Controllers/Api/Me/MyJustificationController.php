<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMyJustificationRequest;
use App\Http\Resources\JustificationResource;
use App\Models\Absence;
use App\Models\Justification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class MyJustificationController extends Controller
{
    public function store(StoreMyJustificationRequest $request, Absence $absence): JsonResponse
    {
        if ($absence->justification()->exists()) {
            throw ValidationException::withMessages([
                'absence' => 'Cette absence a déjà une justification.',
            ]);
        }

        $file = $request->file('file');
        $stored = $file->store("justifications/{$absence->id}", 'local');

        $justification = Justification::create([
            'absence_id' => $absence->id,
            'reason' => $request->input('reason'),
            'file_path' => $stored,
            'original_filename' => $file->getClientOriginalName(),
            'status' => 'pending',
        ]);

        return (new JustificationResource($justification))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Allow a student to delete their OWN justification only when it has been rejected
     * (so they can re-submit fresh evidence). Pending and approved are immutable from
     * the student side — staff handles those.
     */
    public function destroy(Request $request, Justification $justification): Response
    {
        $user = $request->user();
        $student = $user->student;

        if (! $student) {
            abort(403, 'Only students can delete their own justification.');
        }

        $absence = $justification->absence;
        if (! $absence || $absence->student_id !== $student->id) {
            abort(403, "Vous ne pouvez supprimer qu'une justification rattachée à vos absences.");
        }

        if ($justification->status !== 'rejected') {
            throw ValidationException::withMessages([
                'justification' => "Vous ne pouvez supprimer qu'une justification rejetée. Pour annuler une justification en attente, contactez la scolarité.",
            ]);
        }

        // Cleanup the stored file too — orphan files are pure waste.
        if ($justification->file_path && Storage::disk('local')->exists($justification->file_path)) {
            Storage::disk('local')->delete($justification->file_path);
        }

        $justification->delete();

        return response()->noContent();
    }
}
