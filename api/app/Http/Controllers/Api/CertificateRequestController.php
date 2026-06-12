<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProcessCertificateRequestRequest;
use App\Http\Resources\CertificateRequestResource;
use App\Models\CertificateRequest;
use App\Notifications\CertificateRequestProcessedNotification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class CertificateRequestController extends Controller
{
    private const RELATIONS = [
        'student.user',
        'student.enrollments.classGroup',
        'processor',
    ];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = CertificateRequest::query()->with(self::RELATIONS);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('type')) {
            $query->where('type', $request->input('type'));
        }

        // Pending first, then ready/approved/rejected.
        $query->orderByRaw("CASE status WHEN 'pending' THEN 0 WHEN 'ready' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END")
            ->orderByDesc('created_at');

        return CertificateRequestResource::collection($query->paginate($perPage));
    }

    public function show(CertificateRequest $certificateRequest): CertificateRequestResource
    {
        return new CertificateRequestResource($certificateRequest->load(self::RELATIONS));
    }

    public function process(
        ProcessCertificateRequestRequest $request,
        CertificateRequest $certificateRequest,
    ): CertificateRequestResource {
        if ($certificateRequest->status === 'rejected' || $certificateRequest->status === 'ready') {
            throw ValidationException::withMessages([
                'status' => 'Cette demande a déjà été clôturée.',
            ]);
        }

        $certificateRequest->update([
            'status' => $request->input('status'),
            'agent_note' => $request->input('agent_note'),
            'processed_by' => $request->user()->id,
            'processed_at' => now(),
        ]);

        $student = $certificateRequest->student;
        if ($student && $student->user) {
            Notification::send($student->user, new CertificateRequestProcessedNotification($certificateRequest));
        }

        return new CertificateRequestResource($certificateRequest->load(self::RELATIONS));
    }
}
