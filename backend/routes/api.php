<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\BrowserController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\SystemController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\TipController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| CyyMuse API Routes
|--------------------------------------------------------------------------
|
| Semua endpoint di bawah prefix /api.
| Auth: TODO — saat ini terbuka untuk development.
|
*/

// Health (public)
Route::get('/health', [HealthController::class, 'health']);

// Accounts
Route::prefix('accounts')->group(function () {
    Route::get('/', [AccountController::class, 'index']);
    Route::get('/pool-status', [AccountController::class, 'poolStatus']);
    Route::get('/{account}', [AccountController::class, 'show']);
    Route::post('/connect', [AccountController::class, 'connect']);
    Route::post('/{account}/disconnect', [AccountController::class, 'disconnect']);
    Route::post('/{account}/set-manager', [AccountController::class, 'setManager']);
    Route::post('/{account}/test', [AccountController::class, 'test']);
    Route::post('/{account}/sync-quota', [AccountController::class, 'syncQuota']);
    Route::post('/sync-all-quota', [AccountController::class, 'syncAllQuota']);
    Route::post('/{account}/redeem', [AccountController::class, 'redeem']);
});

// Browser & VM per Muse
Route::prefix('browser/{account}')->group(function () {
    Route::post('/status', [BrowserController::class, 'status']);
    Route::post('/open', [BrowserController::class, 'open']);
    Route::post('/navigate', [BrowserController::class, 'navigate']);
    Route::post('/screenshot', [BrowserController::class, 'screenshot']);
    Route::post('/interact', [BrowserController::class, 'interact']);
    Route::post('/takeover', [BrowserController::class, 'takeover']);
    Route::post('/stop', [BrowserController::class, 'stop']);
});

// Tasks (Daftar Tugas)
Route::prefix('tasks')->group(function () {
    Route::get('/', [TaskController::class, 'index']);
    Route::post('/', [TaskController::class, 'store']);
    Route::get('/{task}', [TaskController::class, 'show']);
    Route::post('/{task}/cancel', [TaskController::class, 'cancel']);
    Route::post('/{task}/retry', [TaskController::class, 'retry']);
});

// Chat (Ruang Utama & Chat Privat)
Route::prefix('chat')->group(function () {
    Route::get('/rooms', [ChatController::class, 'rooms']);
    Route::post('/rooms', [ChatController::class, 'createRoom']);
    Route::post('/private/{account}', [ChatController::class, 'privateRoom']);
    Route::get('/rooms/{room}/messages', [ChatController::class, 'messages']);
    Route::post('/rooms/{room}/messages', [ChatController::class, 'send']);
});

// Tips
Route::prefix('tips')->group(function () {
    Route::get('/', [TipController::class, 'index']);
    Route::post('/', [TipController::class, 'store']);
    Route::post('/{tip}/upvote', [TipController::class, 'upvote']);
    Route::post('/{tip}/pin', [TipController::class, 'pin']);
});

// Notifications
Route::prefix('notifications')->group(function () {
    Route::get('/', [NotificationController::class, 'index']);
    Route::get('/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/mark-read', [NotificationController::class, 'markRead']);
    Route::post('/mark-all-read', [NotificationController::class, 'markAllRead']);
});

// Activity log
Route::get('/activity-log', [HealthController::class, 'activityLog']);

// System Export & Import
Route::prefix('system')->group(function () {
    Route::get('/export', [SystemController::class, 'export']);
    Route::post('/import', [SystemController::class, 'import']);
});
