<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Assignment extends Model
{
    /** @use HasFactory<\Database\Factories\AssignmentFactory> */
    use Auditable;
    use HasFactory;

    public const TYPES = ['devoir', 'examen', 'controle', 'tp'];

    /**
     * Workflow status:
     *   draft     — teacher is editing; can still grade.
     *   submitted — teacher has sent to scolarité; edits + grades locked.
     *   published — scolarité has published; visible to enrolled students.
     */
    public const STATUSES = ['draft', 'submitted', 'published'];

    protected $fillable = [
        'subject_id',
        'class_group_id',
        'teacher_id',
        'title',
        'type',
        'max_score',
        'due_date',
        'description',
        'published_at',
        'status',
        'rejection_note',
        'exam_paper_path',
        'exam_paper_original_filename',
        'exam_paper_uploaded_at',
        'exam_paper_printed_at',
    ];

    protected function casts(): array
    {
        return [
            'max_score' => 'decimal:2',
            'due_date' => 'date',
            'published_at' => 'datetime',
            'exam_paper_uploaded_at' => 'datetime',
            'exam_paper_printed_at' => 'datetime',
        ];
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function classGroup(): BelongsTo
    {
        return $this->belongsTo(ClassGroup::class);
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function grades(): HasMany
    {
        return $this->hasMany(Grade::class);
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
    }
}
