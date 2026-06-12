<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AvatarController extends Controller
{
    private const DISK = 'local';
    private const DIR = 'avatars';

    public function upload(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'file', 'max:2048', 'mimes:jpg,jpeg,png,webp'],
        ]);

        $user = $request->user();

        // Drop old avatar if any.
        if ($user->avatar_path && Storage::disk(self::DISK)->exists($user->avatar_path)) {
            Storage::disk(self::DISK)->delete($user->avatar_path);
        }

        $path = $request->file('avatar')->store(self::DIR, self::DISK);
        $user->update(['avatar_path' => $path]);

        return response()->json(['data' => UserResource::make($user->fresh())]);
    }

    public function delete(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user->avatar_path && Storage::disk(self::DISK)->exists($user->avatar_path)) {
            Storage::disk(self::DISK)->delete($user->avatar_path);
        }
        $user->update(['avatar_path' => null]);

        return response()->json(['data' => UserResource::make($user->fresh())]);
    }

    /**
     * Stream a user's avatar by id. Public-ish — any authed user can view
     * any other user's avatar (same as showing names in lists).
     */
    public function show(int $userId): StreamedResponse|Response
    {
        $user = User::findOrFail($userId);
        if (! $user->avatar_path || ! Storage::disk(self::DISK)->exists($user->avatar_path)) {
            abort(404);
        }

        return Storage::disk(self::DISK)->response($user->avatar_path);
    }
}
