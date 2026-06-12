<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssignmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'subject_id' => $this->subject_id,
            'class_group_id' => $this->class_group_id,
            'teacher_id' => $this->teacher_id,
            'title' => $this->title,
            'type' => $this->type,
            'max_score' => $this->max_score,
            'due_date' => $this->due_date?->toDateString(),
            'description' => $this->description,
            'published_at' => $this->published_at,
            'is_published' => $this->published_at !== null,
            'status' => $this->status,
            'rejection_note' => $this->rejection_note,
            'exam_paper_uploaded_at' => $this->exam_paper_uploaded_at,
            'exam_paper_printed_at' => $this->exam_paper_printed_at,
            'exam_paper_original_filename' => $this->exam_paper_original_filename,
            'has_exam_paper' => $this->exam_paper_path !== null,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'subject' => SubjectResource::make($this->whenLoaded('subject')),
            'class_group' => ClassGroupResource::make($this->whenLoaded('classGroup')),
            'teacher' => UserResource::make($this->whenLoaded('teacher')),
            'grades' => GradeResource::collection($this->whenLoaded('grades')),
            'grades_count' => $this->whenCounted('grades'),
        ];
    }
}
