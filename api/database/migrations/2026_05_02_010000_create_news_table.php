<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('news', function (Blueprint $table) {
            $table->id();
            $table->string('title', 200);
            $table->string('excerpt', 500)->nullable();
            $table->text('body');
            $table->timestamp('published_at')->nullable(); // null = draft
            // restrictOnDelete: news outlives its author so we don't lose editorial history.
            $table->foreignId('author_id')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->index(['published_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('news');
    }
};
