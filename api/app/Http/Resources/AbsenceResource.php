<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AbsenceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'student_id' => $this->student_id,
            'course_session_id' => $this->course_session_id,
            'status' => $this->status,
            'created_by' => $this->created_by,
            'student' => StudentResource::make($this->whenLoaded('student')),
            'course_session' => CourseSessionResource::make($this->whenLoaded('courseSession')),
            'creator' => UserResource::make($this->whenLoaded('creator')),
            'justification' => JustificationResource::make($this->whenLoaded('justification')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
