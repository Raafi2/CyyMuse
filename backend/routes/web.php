<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::post('/admin/accounts', [App\Http\Controllers\Api\AccountController::class, 'extensionImport']);
