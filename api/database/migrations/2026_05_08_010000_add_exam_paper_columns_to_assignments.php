<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds exam-paper file fields to assignments. The teacher uploads the PDF of
 * the exam paper (le sujet); the admin downloads it, prints physical copies,
 * and clicks "Copies prêtes" to flag `exam_paper_printed_at`. Only allowed
 * for assignment types `examen` and `devoir` (enforced in the FormRequest).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->string('exam_paper_path', 255)->nullable()->after('status');
            $table->string('exam_paper_original_filename', 255)->nullable()->after('exam_paper_path');
            $table->timestamp('exam_paper_uploaded_at')->nullable()->after('exam_paper_original_filename');
            $table->timestamp('exam_paper_printed_at')->nullable()->after('exam_paper_uploaded_at');
        });
    }

    public function down(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->dropColumn([
                'exam_paper_path',
                'exam_paper_original_filename',
                'exam_paper_uploaded_at',
                'exam_paper_printed_at',
            ]);
        });
    }
};
