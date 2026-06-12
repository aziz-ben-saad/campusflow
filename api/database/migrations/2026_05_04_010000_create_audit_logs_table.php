<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->string('auditable_type', 191);
            $table->unsignedBigInteger('auditable_id')->nullable();
            $table->string('event', 16); // created | updated | deleted
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            // Portable across MySQL + SQLite per decisions.md ("no JSON columns").
            // Cast to array on the model.
            $table->text('old_values')->nullable();
            $table->text('new_values')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['auditable_type', 'auditable_id', 'created_at'], 'audit_logs_target_time_idx');
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};
