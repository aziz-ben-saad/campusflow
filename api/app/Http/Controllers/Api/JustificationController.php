<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BulkValidateJustificationRequest;
use App\Http\Requests\ValidateJustificationRequest;
use App\Http\Resources\JustificationResource;
use App\Models\Justification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class JustificationController extends Controller
{
    private const RELATIONS = [
        'absence.student.user',
        'absence.courseSession.subject',
        'absence.courseSession.classGroup',
        'validator',
    ];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = Justification::query()->with(self::RELATIONS);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        // pending first, then approved/rejected; portable across MySQL + SQLite via CASE.
        $query->orderByRaw("CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END")
            ->orderByDesc('created_at');

        return JustificationResource::collection($query->paginate($perPage));
    }

    public function show(Justification $justification): JustificationResource
    {
        return new JustificationResource($justification->load(self::RELATIONS));
    }

    public function validateJustification(
        ValidateJustificationRequest $request,
        Justification $justification,
    ): JustificationResource {
        if ($justification->status !== 'pending') {
            throw ValidationException::withMessages([
                'status' => 'Cette justification a déjà été traitée.',
            ]);
        }

        $justification->update([
            'status' => $request->input('status'),
            'validation_note' => $request->input('validation_note'),
            'validated_by' => $request->user()->id,
            'validated_at' => now(),
        ]);

        return new JustificationResource($justification->load(self::RELATIONS));
    }

    /**
     * Bulk-validate up to 100 justifications. Only `pending` rows are touched —
     * already-resolved rows are silently skipped, never overwritten.
     * Returns counts: { processed, skipped }.
     */
    public function bulkValidate(BulkValidateJustificationRequest $request): JsonResponse
    {
        $ids = array_values(array_unique(array_map('intval', $request->input('ids'))));
        $status = $request->input('status');
        $note = $request->input('validation_note');
        $userId = $request->user()->id;

        $processed = DB::transaction(function () use ($ids, $status, $note, $userId) {
            return Justification::query()
                ->whereIn('id', $ids)
                ->where('status', 'pending')
                ->update([
                    'status' => $status,
                    'validation_note' => $note,
                    'validated_by' => $userId,
                    'validated_at' => now(),
                ]);
        });

        return response()->json([
            'data' => [
                'processed' => $processed,
                'skipped' => count($ids) - $processed,
                'status' => $status,
            ],
        ]);
    }

    /**
     * Stream the uploaded file. Authorization:
     * - admin / agent → any justification
     * - student       → only if the absence is theirs
     * Anyone else (teacher, anon) → 403.
     */
    public function downloadFile(Request $request, Justification $justification): StreamedResponse
    {
        if ($justification->file_path === null) {
            abort(404, 'Aucun fichier joint à cette justification.');
        }

        $user = $request->user();
        $isStaff = $user->hasAnyRole(['admin', 'agent']);
        $isOwningStudent = $user->student
            && $user->student->id === $justification->absence?->student_id;

        abort_unless($isStaff || $isOwningStudent, 403);

        abort_unless(Storage::disk('local')->exists($justification->file_path), 404);

        return Storage::disk('local')->download(
            $justification->file_path,
            $justification->original_filename ?? basename($justification->file_path),
        );
    }
}
