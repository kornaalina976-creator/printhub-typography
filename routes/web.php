<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CalculationController;
use App\Http\Controllers\DeliveryController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\TemplateBuilderController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/index.html');

Route::prefix('api')->group(function (): void {
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/delivery/post-offices', [DeliveryController::class, 'postOffices']);
    Route::get('/delivery/geocode', [DeliveryController::class, 'geocode']);
    Route::get('/delivery/reverse-geocode', [DeliveryController::class, 'reverseGeocode']);
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/logout', [AuthController::class, 'logout'])->middleware('auth');
    Route::get('/auth/me', [AuthController::class, 'me'])->middleware('auth');

    Route::middleware('auth')->group(function (): void {
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::patch('/profile', [ProfileController::class, 'update']);
        Route::patch('/profile/password', [ProfileController::class, 'updatePassword']);
        Route::delete('/profile', [ProfileController::class, 'destroy']);

        Route::get('/calculations', [CalculationController::class, 'index']);
        Route::post('/calculations', [CalculationController::class, 'store']);
        Route::patch('/calculations/{calculation}', [CalculationController::class, 'update']);
        Route::delete('/calculations/{calculation}', [CalculationController::class, 'destroy']);

        Route::get('/orders', [OrderController::class, 'index']);
        Route::post('/orders', [OrderController::class, 'store']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::post('/orders/{order}/confirm-payment', [OrderController::class, 'confirmPayment']);
        Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);

        Route::post('/template-builder/save', [TemplateBuilderController::class, 'save']);

        Route::get('/admin/statistics', [AdminController::class, 'statistics']);
        Route::get('/admin/orders', [AdminController::class, 'orders']);
        Route::get('/admin/users', [AdminController::class, 'users']);
        Route::get('/admin/calculations', [AdminController::class, 'calculations']);
        Route::delete('/admin/users/{user}', [AdminController::class, 'destroyUser']);
    });
});
