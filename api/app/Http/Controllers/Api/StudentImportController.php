<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * CSV import for students. Expected columns (header row required):
 *   name, email, password, student_number, cin, gender,
 *   birth_date (YYYY-MM-DD), birth_place, address, phone
 *
 * Returns counts: imported / skipped / errors per row.
 */
class StudentImportController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120', 'mimes:csv,txt'],
        ]);

        $path = $request->file('file')->getRealPath();
        $handle = fopen($path, 'r');
        if (! $handle) {
            return response()->json(['message' => 'Impossible de lire le fichier.'], 422);
        }

        // Detect separator: try ';' then ',' on the first line.
        $firstLine = fgets($handle);
        $sep = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';
        rewind($handle);

        $header = fgetcsv($handle, 0, $sep);
        if (! $header) {
            fclose($handle);

            return response()->json(['message' => 'Fichier vide ou en-tête manquante.'], 422);
        }
        $header = array_map(fn ($h) => trim(strtolower((string) $h)), $header);

        $required = ['name', 'email', 'password', 'student_number'];
        foreach ($required as $col) {
            if (! in_array($col, $header, true)) {
                fclose($handle);

                return response()->json([
                    'message' => "Colonne « $col » manquante dans l'en-tête CSV.",
                ], 422);
            }
        }

        $imported = 0;
        $skipped = 0;
        $errors = [];
        $line = 1; // header was line 1

        while (($row = fgetcsv($handle, 0, $sep)) !== false) {
            $line++;
            if (count($row) === 1 && trim((string) $row[0]) === '') {
                continue; // empty line
            }
            $data = [];
            foreach ($header as $i => $col) {
                $data[$col] = isset($row[$i]) ? trim((string) $row[$i]) : null;
            }

            try {
                DB::transaction(function () use ($data) {
                    if (User::where('email', $data['email'])->exists()) {
                        throw new \RuntimeException("Email déjà utilisé : {$data['email']}");
                    }
                    if (Student::where('student_number', $data['student_number'])->exists()) {
                        throw new \RuntimeException("Numéro étudiant déjà utilisé : {$data['student_number']}");
                    }
                    $user = User::create([
                        'name' => $data['name'],
                        'email' => $data['email'],
                        'password' => Hash::make($data['password']),
                    ]);
                    $user->assignRole('student');

                    Student::create([
                        'user_id' => $user->id,
                        'student_number' => $data['student_number'],
                        'cin' => $data['cin'] ?? null,
                        'birth_date' => ! empty($data['birth_date']) ? $data['birth_date'] : null,
                        'birth_place' => $data['birth_place'] ?? null,
                        'address' => $data['address'] ?? null,
                        'gender' => in_array($data['gender'] ?? null, ['M', 'F', 'X'], true) ? $data['gender'] : null,
                        'phone' => $data['phone'] ?? null,
                    ]);
                });
                $imported++;
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = [
                    'line' => $line,
                    'message' => $e->getMessage(),
                ];
            }
        }

        fclose($handle);

        return response()->json([
            'data' => [
                'imported' => $imported,
                'skipped' => $skipped,
                'errors' => array_slice($errors, 0, 20), // cap on response size
                'total_errors' => count($errors),
            ],
        ]);
    }
}
