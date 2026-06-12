<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ClassGroupResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'capacity' => $this->capacity,
            'department_id' => $this->department_id,
            'specialty_id' => $this->specialty_id,
            'academic_year_id' => $this->academic_year_id,
            'level_id' => $this->level_id,
            'head_teacher_id' => $this->head_teacher_id,
            'department' => DepartmentResource::make($this->whenLoaded('department')),
            'specialty' => SpecialtyResource::make($this->whenLoaded('specialty')),
            'academic_year' => AcademicYearResource::make($this->whenLoaded('academicYear')),
            'level' => LevelResource::make($this->whenLoaded('level')),
            'head_teacher' => UserResource::make($this->whenLoaded('headTeacher')),
            'subjects' => SubjectResource::collection($this->whenLoaded('subjects')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
