<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        // `registered_count` and `my_registration_status` come from controller-set extras
        // (set via $event->registered_count = ...) — avoids triggering query inside resource.
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'location' => $this->location,
            'starts_at' => $this->starts_at,
            'ends_at' => $this->ends_at,
            'capacity' => $this->capacity,
            'published_at' => $this->published_at,
            'cancelled_at' => $this->cancelled_at,
            'is_published' => $this->isPublished(),
            'is_draft' => $this->published_at === null,
            'is_cancelled' => $this->isCancelled(),
            'registered_count' => $this->registered_count ?? null,
            'is_full' => isset($this->registered_count)
                ? $this->registered_count >= $this->capacity
                : null,
            'my_registration_status' => $this->my_registration_status ?? null,
            'created_by' => $this->created_by,
            'creator' => UserResource::make($this->whenLoaded('creator')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
