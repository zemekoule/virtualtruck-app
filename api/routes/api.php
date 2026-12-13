<?php

declare(strict_types=1);

use App\Http\Controllers\BusDistanceChallengeController;
use App\Http\Controllers\CancellationController;
use App\Http\Controllers\ChallengeController;
use App\Http\Controllers\GameDataController;
use App\Http\Controllers\HomeCountryController;
use App\Http\Controllers\IngestController;
use App\Http\Controllers\SaveImportController;
use App\Http\Controllers\ThemeController;
use App\Http\Controllers\TokenController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'abilities:ingest'])->group(function () {
    Route::get('/ingest/{game}/{file}', [IngestController::class, 'show']);
    Route::post('/ingest/{game}/{file}', [IngestController::class, 'store']);
});

// Session only, so a plugin token (stored in a plain file) cannot read the data or mint new tokens.
Route::middleware('auth:web')->group(function () {
    Route::get('/user', fn (Request $request) => $request->user());
    Route::put('/user/home-country', [HomeCountryController::class, 'update']);
    Route::put('/user/theme', [ThemeController::class, 'update']);
    Route::get('/games/{game}', [GameDataController::class, 'show']);
    Route::get('/games/{game}/position', [GameDataController::class, 'position']);
    Route::put('/games/{game}/challenges/{challenge}', [ChallengeController::class, 'store']);
    Route::put('/games/{game}/bus-distance-challenges/{id}', [BusDistanceChallengeController::class, 'store'])->whereUuid('id');
    Route::put('/games/{game}/bus-distance-challenges/{id}/accept', [BusDistanceChallengeController::class, 'accept'])->whereUuid('id');
    Route::put('/games/{game}/bus-distance-challenges/{id}/level', [BusDistanceChallengeController::class, 'advance'])->whereUuid('id');
    Route::post('/games/{game}/save', [SaveImportController::class, 'store'])->middleware('throttle:10,1');
    Route::put('/games/{game}/cancellations/{jobId}', [CancellationController::class, 'store']);
    Route::delete('/games/{game}/cancellations/{jobId}', [CancellationController::class, 'destroy']);
    Route::get('/tokens', [TokenController::class, 'index']);
    Route::post('/tokens', [TokenController::class, 'store']);
    Route::delete('/tokens/{id}', [TokenController::class, 'destroy'])->whereNumber('id');
});
