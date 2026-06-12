<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds a `status` column to assignments to support the teacher → agent → students
 * workflow:
 *   - draft: teacher is editing, can still grade.
 *   - submitted: teacher has sent to scolarité; further edits/grades locked.
 *   - published: scolarité has published; visible to enrolled students. Notifications fan out.
 *
 * Existing rows are backfilled by inspecting `published_at` so prior data is preserved.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->string('status', 16)->default('draft')->after('description');
            $table->index('status');
        });

        // Backfill: existing published rows → 'published', otherwise 'draft'.
        DB::table('assignments')->whereNotNull('published_at')->update(['status' => 'published']);
        DB::table('assignments')->whereNull('published_at')->update(['status' => 'draft']);
    }

    public function down(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->dropIndex(['status']);
            $table->dropColumn('status');
        });
    }
};
