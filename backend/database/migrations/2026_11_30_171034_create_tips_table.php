<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tips', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('author_account_id');
            $table->string('title');
            $table->text('body');
            $table->string('category')->nullable();
            $table->boolean('pinned_by_manager')->default(false);
            $table->unsignedInteger('upvote_count')->default(0)->comment('Denormalized counter');
            $table->timestamps();

            $table->foreign('author_account_id')->references('id')->on('accounts')->cascadeOnDelete();
            $table->index(['upvote_count', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tips');
    }
};
