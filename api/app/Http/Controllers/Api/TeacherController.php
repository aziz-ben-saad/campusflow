<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTeacherRequest;
use App\Http\Requests\UpdateTeacherRequest;
use App\Http\Resources\UserResource;
use App\Models\CourseSession;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class TeacherController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = User::role('teacher')->orderBy('name');

        if ($request->filled('q')) {
            $needle = $request->input('q');
            $query->where(function ($q) use ($needle) {
                $q->where('name', 'like', "%{$needle}%")
                    ->orWhere('email', 'like', "%{$needle}%");
            });
        }

        return UserResource::collection($query->paginate($perPage));
    }

    public function store(StoreTeacherRequest $request): JsonResponse
    {
        $user = User::create($request->validated());
        $user->assignRole('teacher');

        return (new UserResource($user))
            ->response()
            ->setStatusCode(201);
    }

    public function show(User $teacher): UserResource
    {
        $this->ensureIsTeacher($teacher);

        return new UserResource($teacher);
    }

    public function update(UpdateTeacherRequest $request, User $teacher): UserResource
    {
        $this->ensureIsTeacher($teacher);

        $data = $request->validated();
        // Don't overwrite the password with null when the field was omitted/blank.
        if (! array_key_exists('password', $data) || $data['password'] === null || $data['password'] === '') {
            unset($data['password']);
        }

        $teacher->update($data);

        return new UserResource($teacher);
    }

    public function destroy(User $teacher): Response
    {
        $this->ensureIsTeacher($teacher);

        // Course sessions FK to teacher_id is restrictOnDelete — block with a friendly 422
        // when the teacher still has sessions assigned. Admin must reassign first.
        if (CourseSession::where('teacher_id', $teacher->id)->exists()) {
            throw ValidationException::withMessages([
                'teacher' => "Impossible de supprimer cet enseignant : il a des séances assignées. Réassignez d'abord ses séances.",
            ]);
        }

        $teacher->delete();

        return response()->noContent();
    }

    private function ensureIsTeacher(User $user): void
    {
        if (! $user->hasRole('teacher')) {
            abort(404);
        }
    }
}
