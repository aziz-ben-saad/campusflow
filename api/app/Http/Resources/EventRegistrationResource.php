<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventRegistrationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'student_id' => $this->student_id,
            'status' => $this->status,
            'registered_at' => $this->registered_at,
            'cancelled_at' => $this->cancelled_at,
            'event' => EventResource::make($this->whenLoaded('event')),
            'student' => StudentResource::make($this->whenLoaded('student')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
