<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CourseMaterialComment extends Model
{
    /** @use HasFactory<\Database\Factories\CourseMaterialCommentFactory> */
    use HasFactory;

    protected $fillable = [
        'course_material_id',
        'user_id',
        'body',
    ];

    public function courseMaterial(): BelongsTo
    {
        return $this->belongsTo(CourseMaterial::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
