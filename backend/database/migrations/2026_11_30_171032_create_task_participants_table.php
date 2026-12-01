<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('task_participants', function (Blueprint $table) {
            $table->id();
            $table->uuid('task_id');
            $table->uuid('account_id');
            $table->enum('participant_role', ['pelaksana', 'pendukung', 'pereview']);
            $table->enum('joined_via', ['ditunjuk', 'claim', 'manager']);
            $table->timestamps();

            $table->foreign('task_id')->references('id')->on('tasks')->cascadeOnDelete();
            $table->foreign('account_id')->references('id')->on('accounts')->cascadeOnDelete();
            $table->unique(['task_id', 'account_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_participants');
    }
};
