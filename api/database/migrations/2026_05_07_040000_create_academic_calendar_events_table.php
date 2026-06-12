<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic_calendar_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->date('starts_on');
            $table->date('ends_on')->nullable(); // null = single-day event
            $table->string('kind', 32)->default('other'); // period | holiday | exam | public_holiday | other
            $table->string('color', 16)->default('#94a3b8'); // hex for the dot
            $table->timestamps();

            $table->index(['academic_year_id', 'starts_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academic_calendar_events');
    }
};
