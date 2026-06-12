<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GradeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'assignment_id' => $this->assignment_id,
            'student_id' => $this->student_id,
            'score' => $this->score,
            'comment' => $this->comment,
            'graded_at' => $this->graded_at,
            'student' => StudentResource::make($this->whenLoaded('student')),
            'assignment' => AssignmentResource::make($this->whenLoaded('assignment')),
        ];
    }
}
