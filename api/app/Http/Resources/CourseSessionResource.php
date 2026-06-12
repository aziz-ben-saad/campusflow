<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CourseSessionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'subject_id' => $this->subject_id,
            'teacher_id' => $this->teacher_id,
            'class_group_id' => $this->class_group_id,
            'kind' => $this->kind,
            'session_date' => $this->session_date?->toDateString(),
            'start_time' => $this->formatTime($this->start_time),
            'end_time' => $this->formatTime($this->end_time),
            'room' => $this->room,
            'subject' => SubjectResource::make($this->whenLoaded('subject')),
            'teacher' => UserResource::make($this->whenLoaded('teacher')),
            'class_group' => ClassGroupResource::make($this->whenLoaded('classGroup')),
            'marks_count' => $this->whenCounted('absences'),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }

    private function formatTime(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        return substr((string) $value, 0, 5);
    }
}
