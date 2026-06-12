<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained()->restrictOnDelete();
            $table->foreignId('class_group_id')->constrained()->restrictOnDelete();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->string('title', 200);
            $table->string('type', 32); // devoir | examen | controle | tp
            $table->decimal('max_score', 5, 2)->default(20);
            $table->date('due_date')->nullable();
            $table->text('description')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->index(['class_group_id', 'subject_id', 'due_date'], 'assignments_group_subject_date_idx');
            $table->index('teacher_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assignments');
    }
};
