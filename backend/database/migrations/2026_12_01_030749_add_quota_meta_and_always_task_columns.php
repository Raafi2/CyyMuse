<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', function (Blueprint $table) {
            $table->string('extra_left')->nullable()->after('bonus_token_balance');
            $table->string('weekly_reset_label')->nullable()->after('limit_reset_at');
            $table->string('vm_state')->nullable()->after('online_status');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->boolean('is_always')->default(false)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('accounts', function (Blueprint $table) {
            $table->dropColumn(['extra_left', 'weekly_reset_label', 'vm_state']);
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropColumn('is_always');
        });
    }
};
