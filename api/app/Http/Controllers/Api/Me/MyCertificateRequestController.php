<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMyCertificateRequestRequest;
use App\Http\Resources\CertificateRequestResource;
use App\Models\CertificateRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MyCertificateRequestController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $student = $request->user()->student;
        abort_unless($student, 404, "Aucun dossier étudiant rattaché à ce compte.");

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = CertificateRequest::query()
            ->where('student_id', $student->id)
            ->with(['processor'])
            ->orderByDesc('created_at');

        return CertificateRequestResource::collection($query->paginate($perPage));
    }

    public function store(StoreMyCertificateRequestRequest $request): JsonResponse
    {
        $student = $request->user()->student;
        abort_unless($student, 404, "Aucun dossier étudiant rattaché à ce compte.");

        $req = CertificateRequest::create([
            'student_id' => $student->id,
            'type' => $request->input('type'),
            'reason' => $request->input('reason'),
            'status' => 'pending',
        ]);

        return (new CertificateRequestResource($req->load('processor')))
            ->response()
            ->setStatusCode(201);
    }
}
