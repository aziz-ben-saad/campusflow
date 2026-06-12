<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Student;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudentExportController extends Controller
{
    /**
     * Stream a CSV of students. Filterable by class_group_id (typical use case
     * for printing a class roster).
     */
    public function __invoke(Request $request): StreamedResponse
    {
        $query = Student::query()->with(['user', 'enrollments.classGroup', 'enrollments.academicYear']);

        if ($request->filled('class_group_id')) {
            $groupId = (int) $request->input('class_group_id');
            $query->whereHas('enrollments', fn ($q) => $q->where('class_group_id', $groupId));
        }

        $filename = 'etudiants-'.now()->format('Y-m-d-Hi').'.csv';

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            // BOM so Excel reads accents properly.
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'Numéro étudiant',
                'CIN',
                'Nom complet',
                'Email',
                'Genre',
                'Date de naissance',
                'Lieu de naissance',
                'Adresse',
                'Téléphone',
                'Groupes',
            ], ';');

            $query->orderBy('student_number')->chunk(200, function ($chunk) use ($out) {
                foreach ($chunk as $s) {
                    $groups = $s->enrollments
                        ->filter(fn ($e) => $e->classGroup !== null)
                        ->map(fn ($e) => $e->classGroup->name . ($e->academicYear ? " ({$e->academicYear->name})" : ''))
                        ->unique()
                        ->implode(' / ');

                    fputcsv($out, [
                        $s->student_number,
                        $s->cin,
                        $s->user?->name,
                        $s->user?->email,
                        $s->gender,
                        $s->birth_date?->toDateString(),
                        $s->birth_place,
                        $s->address,
                        $s->phone,
                        $groups,
                    ], ';');
                }
            });

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'no-store, no-cache',
        ]);
    }
}
