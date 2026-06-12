<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademicCalendarEvent extends Model
{
    /** @use HasFactory<\Database\Factories\AcademicCalendarEventFactory> */
    use HasFactory;

    public const KINDS = ['period', 'holiday', 'exam', 'public_holiday', 'other'];

    protected $fillable = [
        'academic_year_id',
        'title',
        'description',
        'starts_on',
        'ends_on',
        'kind',
        'color',
    ];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
        ];
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }
}
