<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('class_groups', function (Blueprint $table) {
            $table->id();
            $table->string('name', 32);
            $table->foreignId('department_id')
                ->constrained()
                ->restrictOnDelete();
            $table->foreignId('specialty_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->foreignId('academic_year_id')
                ->constrained()
                ->restrictOnDelete();
            $table->foreignId('level_id')
                ->constrained()
                ->restrictOnDelete();
            $table->unsignedSmallInteger('capacity');
            $table->timestamps();

            $table->unique(['name', 'academic_year_id'], 'class_groups_name_year_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('class_groups');
    }
};
