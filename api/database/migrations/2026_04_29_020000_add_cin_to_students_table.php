<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->string('cin', 20)->nullable()->unique()->after('student_number');
            $table->string('address', 200)->nullable()->after('birth_place');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropUnique(['cin']);
            $table->dropColumn(['cin', 'address']);
        });
    }
};
