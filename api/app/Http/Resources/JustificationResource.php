<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JustificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'absence_id' => $this->absence_id,
            'reason' => $this->reason,
            'has_file' => $this->file_path !== null,
            'original_filename' => $this->original_filename,
            'status' => $this->status,
            'validated_by' => $this->validated_by,
            'validated_at' => $this->validated_at,
            'validation_note' => $this->validation_note,
            'absence' => AbsenceResource::make($this->whenLoaded('absence')),
            'validator' => UserResource::make($this->whenLoaded('validator')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
