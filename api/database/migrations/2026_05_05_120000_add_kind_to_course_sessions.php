<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('course_sessions', function (Blueprint $table) {
            // 'course' (default) | 'td' | 'tp' | 'exam'. Validated server-side via FormRequest
            // (we keep the column as portable string per the SQLite-tests / MySQL-prod rule).
            $table->string('kind', 20)->default('course')->after('class_group_id');
            $table->index('kind', 'course_sessions_kind_idx');
        });
    }

    public function down(): void
    {
        Schema::table('course_sessions', function (Blueprint $table) {
            $table->dropIndex('course_sessions_kind_idx');
            $table->dropColumn('kind');
        });
    }
};
