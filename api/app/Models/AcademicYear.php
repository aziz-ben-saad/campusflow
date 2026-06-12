<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AcademicYear extends Model
{
    /** @use HasFactory<\Database\Factories\AcademicYearFactory> */
    use HasFactory;

    protected $fillable = ['name', 'starts_on', 'ends_on'];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
        ];
    }

    public function isCurrent(): bool
    {
        if (! $this->starts_on || ! $this->ends_on) {
            return false;
        }

        $today = CarbonImmutable::today();

        return $today->greaterThanOrEqualTo($this->starts_on)
            && $today->lessThanOrEqualTo($this->ends_on);
    }
}
