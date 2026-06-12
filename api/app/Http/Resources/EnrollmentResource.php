<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EnrollmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'student_id' => $this->student_id,
            'academic_year_id' => $this->academic_year_id,
            'department_id' => $this->department_id,
            'specialty_id' => $this->specialty_id,
            'class_group_id' => $this->class_group_id,
            'level_id' => $this->level_id,
            'status' => $this->status,
            'student' => StudentResource::make($this->whenLoaded('student')),
            'academic_year' => AcademicYearResource::make($this->whenLoaded('academicYear')),
            'department' => DepartmentResource::make($this->whenLoaded('department')),
            'specialty' => SpecialtyResource::make($this->whenLoaded('specialty')),
            'class_group' => ClassGroupResource::make($this->whenLoaded('classGroup')),
            'level' => LevelResource::make($this->whenLoaded('level')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
