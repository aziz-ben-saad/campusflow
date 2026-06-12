<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CertificateRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'student_id' => $this->student_id,
            'type' => $this->type,
            'reason' => $this->reason,
            'status' => $this->status,
            'processed_by' => $this->processed_by,
            'processed_at' => $this->processed_at,
            'agent_note' => $this->agent_note,
            'student' => StudentResource::make($this->whenLoaded('student')),
            'processor' => UserResource::make($this->whenLoaded('processor')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
