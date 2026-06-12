<?php

namespace Database\Seeders;

use App\Models\Level;
use Illuminate\Database\Seeder;

class LevelSeeder extends Seeder
{
    public const LEVELS = [
        ['name' => 'L1', 'rank' => 1],
        ['name' => 'L2', 'rank' => 2],
        ['name' => 'L3', 'rank' => 3],
        ['name' => 'M1', 'rank' => 4],
        ['name' => 'M2', 'rank' => 5],
    ];

    public function run(): void
    {
        foreach (self::LEVELS as $row) {
            Level::firstOrCreate(['name' => $row['name']], $row);
        }
    }
}
