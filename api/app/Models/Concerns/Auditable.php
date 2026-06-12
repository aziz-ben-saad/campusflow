<?php

namespace App\Models\Concerns;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request as RequestFacade;

/**
 * Records create/update/delete events on this model into `audit_logs`.
 *
 * Override `auditExclude(): array` on the model to add fields to skip
 * (defaults: id, created_at, updated_at).
 */
trait Auditable
{
    protected static function bootAuditable(): void
    {
        static::created(function (Model $model): void {
            $model->writeAudit(AuditLog::EVENT_CREATED, null, $model->scrubAuditAttributes($model->getAttributes()));
        });

        static::updated(function (Model $model): void {
            $changes = $model->scrubAuditAttributes($model->getChanges());
            if ($changes === []) {
                return;
            }
            $original = [];
            foreach (array_keys($changes) as $key) {
                $original[$key] = $model->getOriginal($key);
            }
            $model->writeAudit(AuditLog::EVENT_UPDATED, $original, $changes);
        });

        static::deleted(function (Model $model): void {
            $model->writeAudit(
                AuditLog::EVENT_DELETED,
                $model->scrubAuditAttributes($model->getOriginal()),
                null,
            );
        });
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    /** Default columns to ignore when serializing audit snapshots. */
    public function auditExclude(): array
    {
        return ['id', 'created_at', 'updated_at', 'password', 'remember_token'];
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function scrubAuditAttributes(array $attributes): array
    {
        return array_diff_key($attributes, array_flip($this->auditExclude()));
    }

    private function writeAudit(string $event, ?array $old, ?array $new): void
    {
        AuditLog::create([
            'auditable_type' => static::class,
            'auditable_id' => $this->getKey(),
            'event' => $event,
            'user_id' => Auth::id(),
            'old_values' => $old,
            'new_values' => $new,
            'ip_address' => RequestFacade::ip(),
        ]);
    }
}
