<?php

namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Http\Resources\StudentResource;
use Illuminate\Http\Request;

class MyStudentController extends Controller
{
    public function __invoke(Request $request): StudentResource
    {
        $student = $request->user()->student;

        if (! $student) {
            abort(404, 'No student record linked to this user.');
        }

        return new StudentResource($student->load('user'));
    }
}
