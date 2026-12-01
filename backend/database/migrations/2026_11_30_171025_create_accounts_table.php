<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('identity_key')->unique()->comment('Identitas unik akun dari validasi token Muse');
            $table->string('display_name');
            $table->enum('role', ['manager', 'member'])->default('member');
            $table->string('plan')->default('Free');
            $table->unsignedTinyInteger('limit_used_pct')->nullable()->comment('0-100, NULL = belum pernah dicek');
            $table->timestamp('limit_reset_at')->nullable();
            $table->unsignedBigInteger('bonus_token_balance')->default(0);
            $table->timestamp('muse_joined_at')->nullable()->comment('Tanggal akun Muse dibuat - dasar jendela 48 jam');
            $table->timestamp('connected_at')->nullable()->comment('Tanggal tersambung ke CyyMuse');
            $table->enum('redeem_status', ['sudah', 'belum', 'di_luar_jendela'])->default('belum');
            $table->binary('session_token_enc')->nullable()->comment('Token sesi terenkripsi AES-256-GCM');
            $table->string('token_fingerprint', 10)->nullable()->comment('4 karakter terakhir token');
            $table->enum('auth_status', ['terhubung', 'terputus', 'menunggu_verifikasi', 'token_kedaluwarsa'])->default('terputus');
            $table->enum('health_status', ['sehat', 'bermasalah', 'belum_dites'])->default('belum_dites');
            $table->timestamp('last_used_at')->nullable();
            $table->unsignedInteger('use_count')->default(0);
            $table->timestamp('last_keepalive_at')->nullable();
            $table->string('proxy_label')->nullable();
            $table->binary('proxy_credentials_enc')->nullable();
            $table->enum('online_status', ['online', 'bekerja', 'idle', 'offline'])->default('offline');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index('auth_status');
            $table->index('health_status');
            $table->index('role');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('accounts');
    }
};
