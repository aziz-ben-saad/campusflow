<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CertificateRequest extends Model
{
    /** @use HasFactory<\Database\Factories\CertificateRequestFactory> */
    use HasFactory;

    public const STATUSES = ['pending', 'approved', 'rejected', 'ready'];

    public const TYPES = [
        'attestation_presence',
        'attestation_scolarite',
        'attestation_reussite',
        'releve_notes',
        'attestation_stage',
    ];

    protected $fillable = [
        'student_id',
        'type',
        'reason',
        'status',
        'processed_by',
        'processed_at',
        'agent_note',
    ];

    protected function casts(): array
    {
        return ['processed_at' => 'datetime'];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function processor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by');
    }
}
