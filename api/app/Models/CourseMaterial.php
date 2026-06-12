<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CourseMaterial extends Model
{
    /** @use HasFactory<\Database\Factories\CourseMaterialFactory> */
    use HasFactory;

    protected $fillable = [
        'subject_id',
        'class_group_id',
        'teacher_id',
        'title',
        'description',
        'period',
    ];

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

    public function documents(): HasMany
    {
        return $this->hasMany(CourseModuleDocument::class)->orderBy('position');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(CourseMaterialComment::class);
    }
}
