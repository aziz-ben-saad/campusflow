<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('justifications', function (Blueprint $table) {
            $table->id();
            // 1:1 with absence — unique enforces it.
            $table->foreignId('absence_id')->unique()->constrained()->cascadeOnDelete();
            $table->text('reason');
            $table->string('file_path', 255)->nullable();
            $table->string('original_filename', 255)->nullable();
            $table->string('status', 16)->default('pending'); // pending | approved | rejected
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('validated_at')->nullable();
            $table->text('validation_note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('justifications');
    }
};
