<?php

namespace App\Services;

use App\Models\ClassGroup;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Level;
use App\Models\Setting;
use App\Models\Specialty;
use Illuminate\Support\Facades\DB;

class ClassGroupDistributor
{
    /**
     * Idempotently distribute enrollments in the given bucket into ClassGroups
     * of size `settings.default_group_size`. Existing groups in the bucket are
     * filled to capacity before new ones are created. Without `force`, only
     * enrollments missing `class_group_id` are touched. With `force=true`,
     * every enrollment in the bucket is cleared and re-assigned.
     *
     * @return array{
     *   assigned: int,
     *   created_groups: int,
     *   group_size: int,
     *   bucket: array{academic_year_id:int, department_id:int, specialty_id:?int, level_id:int}
     * }
     */
    public static function run(
        int $academicYearId,
        int $departmentId,
        ?int $specialtyId,
        int $levelId,
        bool $force = false,
    ): array {
        $size = max(1, Setting::getInt('default_group_size', 25));

        return DB::transaction(function () use ($academicYearId, $departmentId, $specialtyId, $levelId, $force, $size) {
            $bucketScope = fn ($q) => $q
                ->where('academic_year_id', $academicYearId)
                ->where('department_id', $departmentId)
                ->where('level_id', $levelId)
                ->when(
                    $specialtyId === null,
                    fn ($q) => $q->whereNull('specialty_id'),
                    fn ($q) => $q->where('specialty_id', $specialtyId),
                );

            // 1. Targets
            if ($force) {
                Enrollment::query()->tap($bucketScope)->update(['class_group_id' => null]);
                $targets = Enrollment::query()->tap($bucketScope)->orderBy('id')->get();
            } else {
                $targets = Enrollment::query()
                    ->tap($bucketScope)
                    ->whereNull('class_group_id')
                    ->orderBy('id')
                    ->get();
            }

            // 2. Existing groups in bucket, ordered by name
            $groups = ClassGroup::query()
                ->tap($bucketScope)
                ->orderBy('name')
                ->get();

            $existingNames = $groups->pluck('name')->all();
            $remaining = $targets->all();
            $assigned = 0;
            $created = 0;

            // 3. Fill existing groups up to capacity
            foreach ($groups as $group) {
                $occupied = Enrollment::query()
                    ->where('class_group_id', $group->id)
                    ->count();
                $available = max(0, $group->capacity - $occupied);
                $take = min($available, count($remaining));

                if ($take > 0) {
                    $batch = array_splice($remaining, 0, $take);
                    Enrollment::query()
                        ->whereIn('id', array_column($batch, 'id'))
                        ->update(['class_group_id' => $group->id]);
                    $assigned += $take;
                }
            }

            // 4. Create new groups for any leftovers
            if (count($remaining) > 0) {
                $namePrefix = self::buildNamePrefix($departmentId, $specialtyId, $levelId);
                $letterIdx = 0;

                while (count($remaining) > 0) {
                    do {
                        $candidate = $namePrefix.'-'.self::letterFor($letterIdx);
                        $letterIdx++;
                    } while (in_array($candidate, $existingNames, true));
                    $existingNames[] = $candidate;

                    $group = ClassGroup::create([
                        'name' => $candidate,
                        'department_id' => $departmentId,
                        'specialty_id' => $specialtyId,
                        'academic_year_id' => $academicYearId,
                        'level_id' => $levelId,
                        'capacity' => $size,
                    ]);
                    $created++;

                    $take = min($size, count($remaining));
                    $batch = array_splice($remaining, 0, $take);
                    Enrollment::query()
                        ->whereIn('id', array_column($batch, 'id'))
                        ->update(['class_group_id' => $group->id]);
                    $assigned += $take;
                }
            }

            return [
                'assigned' => $assigned,
                'created_groups' => $created,
                'group_size' => $size,
                'bucket' => [
                    'academic_year_id' => $academicYearId,
                    'department_id' => $departmentId,
                    'specialty_id' => $specialtyId,
                    'level_id' => $levelId,
                ],
            ];
        });
    }

    private static function buildNamePrefix(int $departmentId, ?int $specialtyId, int $levelId): string
    {
        $level = Level::find($levelId)?->name ?? 'L';
        $deptCode = Department::find($departmentId)?->code ?? 'X';
        $specCode = $specialtyId === null ? null : Specialty::find($specialtyId)?->code;

        return $specCode === null
            ? $level.'-'.$deptCode
            : $level.'-'.$deptCode.'-'.$specCode;
    }

    /**
     * 0 -> A, 1 -> B, ..., 25 -> Z, 26 -> AA, 27 -> AB, ...
     */
    private static function letterFor(int $index): string
    {
        $letters = '';
        $i = $index;
        do {
            $letters = chr(65 + ($i % 26)).$letters;
            $i = intdiv($i, 26) - 1;
        } while ($i >= 0);

        return $letters;
    }
}
