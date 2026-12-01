<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invite_redeem_histories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code_fingerprint')->comment('Hash kode, bukan kode utuh');
            $table->uuid('inviter_account_id');
            $table->uuid('target_account_id');
            $table->timestamp('redeemed_at');
            $table->timestamps();

            $table->foreign('inviter_account_id')->references('id')->on('accounts');
            $table->foreign('target_account_id')->references('id')->on('accounts');
            $table->unique('target_account_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invite_redeem_histories');
    }
};
