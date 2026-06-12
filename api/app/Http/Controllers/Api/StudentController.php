<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreStudentRequest;
use App\Http\Requests\UpdateStudentRequest;
use App\Http\Resources\StudentResource;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class StudentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = Student::query()->with('user');

        // Free-text search over student_number, cin, and the related user's name+email.
        if ($request->filled('search')) {
            $needle = trim((string) $request->input('search'));
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $needle).'%';
            $query->where(function ($q) use ($like) {
                $q->where('student_number', 'like', $like)
                  ->orWhere('cin', 'like', $like)
                  ->orWhereHas('user', function ($u) use ($like) {
                      $u->where('name', 'like', $like)->orWhere('email', 'like', $like);
                  });
            });
        }

        $students = $query->orderBy('student_number')->paginate($perPage);

        return StudentResource::collection($students);
    }

    public function store(StoreStudentRequest $request): JsonResponse
    {
        $data = $request->validated();

        $student = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
            ]);
            $user->assignRole('student');

            return Student::create([
                'user_id' => $user->id,
                'student_number' => $data['student_number'],
                'cin' => $data['cin'] ?? null,
                'birth_date' => $data['birth_date'] ?? null,
                'birth_place' => $data['birth_place'] ?? null,
                'address' => $data['address'] ?? null,
                'gender' => $data['gender'] ?? null,
                'phone' => $data['phone'] ?? null,
            ]);
        });

        return (new StudentResource($student->load('user')))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Student $student): StudentResource
    {
        return new StudentResource($student->load('user'));
    }

    public function update(UpdateStudentRequest $request, Student $student): StudentResource
    {
        $student->update($request->validated());

        return new StudentResource($student->load('user'));
    }

    public function destroy(Student $student): Response
    {
        // Delete Student via Eloquent first so the model `deleted` event fires
        // (audit trail). Enrollments cascade off Student. Then drop the User.
        DB::transaction(function () use ($student) {
            $user = $student->user;
            $student->delete();
            $user?->delete();
        });

        return response()->noContent();
    }
}
