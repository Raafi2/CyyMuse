<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('room_members', function (Blueprint $table) {
            $table->id();
            $table->uuid('room_id');
            $table->string('member_kind')->comment('owner atau account');
            $table->uuid('member_id')->nullable()->comment('NULL jika member_kind = owner');
            $table->timestamps();

            $table->foreign('room_id')->references('id')->on('rooms')->cascadeOnDelete();
            $table->unique(['room_id', 'member_kind', 'member_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('room_members');
    }
};
