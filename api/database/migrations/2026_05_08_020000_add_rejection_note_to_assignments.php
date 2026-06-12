<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds a `rejection_note` column to assignments. Set when admin/agent rejects
 * a submitted devoir (status returns to 'draft' so the teacher can fix and
 * resubmit). The note is shown to the teacher in their dashboard / detail view.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->text('rejection_note')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->dropColumn('rejection_note');
        });
    }
};
