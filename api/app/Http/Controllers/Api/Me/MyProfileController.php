<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateMyProfileRequest;
use App\Http\Resources\UserResource;

class MyProfileController extends Controller
{
    public function update(UpdateMyProfileRequest $request): UserResource
    {
        $user = $request->user();
        $data = $request->validated();

        // current_password is purely a guard, never persisted.
        unset($data['current_password']);

        // Don't overwrite the password hash with null when the field was omitted/blank.
        if (! array_key_exists('password', $data) || $data['password'] === null || $data['password'] === '') {
            unset($data['password']);
        }

        $user->update($data);

        return new UserResource($user->fresh());
    }
}
