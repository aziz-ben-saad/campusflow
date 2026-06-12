<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        // $this is an Illuminate\Notifications\DatabaseNotification.
        // Renamed `data` → `payload` to avoid collision with Laravel's `data` wrapping
        // (JsonResource skips the wrapper if `toArray()` already exposes a `data` key,
        // breaking `assertJsonPath('data.is_read', ...)` on single-resource responses).
        return [
            'id' => $this->id,
            'type' => $this->type,
            'payload' => $this->data,
            'read_at' => $this->read_at,
            'is_read' => $this->read_at !== null,
            'created_at' => $this->created_at,
        ];
    }
}
