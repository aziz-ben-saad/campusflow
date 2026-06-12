<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CourseModuleDocument extends Model
{
    /** @use HasFactory<\Database\Factories\CourseModuleDocumentFactory> */
    use HasFactory;

    protected $fillable = [
        'course_material_id',
        'file_path',
        'original_filename',
        'mime_type',
        'size_bytes',
        'position',
    ];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'position' => 'integer',
        ];
    }

    public function courseMaterial(): BelongsTo
    {
        return $this->belongsTo(CourseMaterial::class);
    }
}
