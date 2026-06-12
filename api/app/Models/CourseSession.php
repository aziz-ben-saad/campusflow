<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CourseSession extends Model
{
    /** @use HasFactory<\Database\Factories\CourseSessionFactory> */
    use HasFactory, Auditable;

    public const KINDS = ['course', 'td', 'tp', 'exam'];

    protected $attributes = [
        'kind' => 'course',
    ];

    protected $fillable = [
        'subject_id',
        'teacher_id',
        'class_group_id',
        'kind',
        'session_date',
        'start_time',
        'end_time',
        'room',
    ];

    protected function casts(): array
    {
        return [
            'session_date' => 'date',
        ];
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function classGroup(): BelongsTo
    {
        return $this->belongsTo(ClassGroup::class);
    }

    public function absences(): HasMany
    {
        return $this->hasMany(Absence::class);
    }
}
