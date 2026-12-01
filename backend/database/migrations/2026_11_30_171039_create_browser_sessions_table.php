<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('browser_sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('account_id');
            $table->enum('vm_state', ['berjalan', 'tidur', 'mati', 'terkunci'])->default('mati');
            $table->boolean('takeover_by_owner')->default(false);
            $table->timestamp('takeover_started_at')->nullable();
            $table->json('tabs')->nullable()->comment('Ringkas: judul + host saja');
            $table->timestamps();

            $table->foreign('account_id')->references('id')->on('accounts')->cascadeOnDelete();
            $table->unique('account_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('browser_sessions');
    }
};
