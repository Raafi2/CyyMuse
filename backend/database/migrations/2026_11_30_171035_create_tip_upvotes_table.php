<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tip_upvotes', function (Blueprint $table) {
            $table->id();
            $table->uuid('tip_id');
            $table->uuid('voter_id');
            $table->timestamps();

            $table->foreign('tip_id')->references('id')->on('tips')->cascadeOnDelete();
            $table->foreign('voter_id')->references('id')->on('accounts')->cascadeOnDelete();
            $table->unique(['tip_id', 'voter_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tip_upvotes');
    }
};
