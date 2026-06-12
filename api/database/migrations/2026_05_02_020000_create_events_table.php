<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->string('title', 200);
            $table->text('description');
            $table->string('location', 200)->nullable();
            $table->timestamp('starts_at');
            $table->timestamp('ends_at')->nullable();
            // capacity required, no default — must be set explicitly per CLAUDE.md no-magic-numbers rule.
            $table->unsignedSmallInteger('capacity');
            $table->timestamp('published_at')->nullable(); // null = draft
            $table->timestamp('cancelled_at')->nullable();
            // created_by restrictOnDelete: keep editorial history if author leaves.
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->index(['published_at']);
            $table->index(['starts_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
