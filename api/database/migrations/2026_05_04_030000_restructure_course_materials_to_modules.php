<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Restructure: a `course_material` is now a *module* that owns many documents.
 *
 * - Add `course_module_documents` table.
 * - Backfill existing materials' file info into a single document each.
 * - Add `period` (Semestre 1 / Semestre 2 / etc.) on `course_materials`.
 * - Drop the file fields from `course_materials`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('course_module_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_material_id')->constrained()->cascadeOnDelete();
            $table->string('file_path', 255);
            $table->string('original_filename', 200);
            $table->string('mime_type', 100);
            $table->unsignedBigInteger('size_bytes');
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->index(['course_material_id', 'position']);
        });

        // Backfill — only attempt if old columns are still present (handles re-runs cleanly).
        if (Schema::hasColumn('course_materials', 'file_path')) {
            $now = now();
            DB::table('course_materials')
                ->whereNotNull('file_path')
                ->orderBy('id')
                ->each(function ($row) use ($now) {
                    DB::table('course_module_documents')->insert([
                        'course_material_id' => $row->id,
                        'file_path' => $row->file_path,
                        'original_filename' => $row->original_filename,
                        'mime_type' => $row->mime_type,
                        'size_bytes' => $row->size_bytes,
                        'position' => 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                });
        }

        Schema::table('course_materials', function (Blueprint $table) {
            // Optional course period (e.g. "Semestre 1"). Free string for flexibility.
            if (! Schema::hasColumn('course_materials', 'period')) {
                $table->string('period', 32)->nullable()->after('description');
            }
        });

        // Drop the now-relocated file columns.
        Schema::table('course_materials', function (Blueprint $table) {
            foreach (['file_path', 'original_filename', 'mime_type', 'size_bytes'] as $col) {
                if (Schema::hasColumn('course_materials', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }

    public function down(): void
    {
        Schema::table('course_materials', function (Blueprint $table) {
            $table->string('file_path', 255)->nullable();
            $table->string('original_filename', 200)->nullable();
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            $table->dropColumn('period');
        });

        // Restore the first document of each material into the parent row, then drop the table.
        if (Schema::hasTable('course_module_documents')) {
            $rows = DB::table('course_module_documents')
                ->orderBy('course_material_id')
                ->orderBy('position')
                ->get()
                ->groupBy('course_material_id');
            foreach ($rows as $materialId => $docs) {
                $first = $docs->first();
                DB::table('course_materials')->where('id', $materialId)->update([
                    'file_path' => $first->file_path,
                    'original_filename' => $first->original_filename,
                    'mime_type' => $first->mime_type,
                    'size_bytes' => $first->size_bytes,
                ]);
            }
            Schema::dropIfExists('course_module_documents');
        }
    }
};
