<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('title');
            $table->text('brief')->nullable();
            $table->enum('kind', ['chat', 'riset', 'browser', 'dokumen', 'lainnya'])->default('chat');
            $table->enum('mode', ['ditugaskan', 'claim', 'semua'])->default('ditugaskan');
            $table->enum('status', ['baru', 'antre', 'dikerjakan', 'selesai', 'gagal', 'dibatalkan'])->default('baru');
            $table->string('created_by')->comment('owner atau account UUID');
            $table->text('manager_note')->nullable();
            $table->string('idempotency_key')->unique();
            $table->uuid('sticky_account_id')->nullable();
            $table->json('checkpoint')->nullable();
            $table->unsignedTinyInteger('attempt_count')->default(0);
            $table->unsignedTinyInteger('priority')->default(0)->comment('0=normal, 1=tinggi');
            $table->uuid('parent_task_id')->nullable()->comment('Tugas sebelumnya jika dijalankan ulang');
            $table->uuid('template_id')->nullable()->comment('Template yang dipakai');
            $table->uuid('room_id')->nullable()->comment('Thread room untuk tugas ini');
            $table->timestamps();

            $table->index('status');
            $table->index(['status', 'priority', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
