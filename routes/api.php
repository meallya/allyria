<?php

use App\Http\Controllers\Api\BookController;
use App\Http\Controllers\Api\BookBookmarkController;
use App\Http\Controllers\Api\BookHighlightController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CollectionController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\LibraryOverviewController;
use App\Http\Controllers\Api\ReadingGoalController;
use App\Http\Controllers\Api\ReadingProgressController;
use App\Http\Controllers\Api\ReadingSessionController;
use App\Http\Controllers\Api\SessionController;
use App\Http\Middleware\EnsureAllyriaOwner;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/login', [SessionController::class, 'store'])->middleware('throttle:6,1');

Route::middleware(['auth:sanctum', EnsureAllyriaOwner::class])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::get('/dashboard', DashboardController::class);
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);

    Route::get('/books/{book}/cover', [BookController::class, 'cover'])->name('api.books.cover');
    Route::post('/books/import', [BookController::class, 'import'])->name('api.books.import');
    Route::get('/books/{book}/files/{file}', [BookController::class, 'downloadFile'])
        ->name('api.books.files.download');
    Route::delete('/books/{book}/files/{file}', [BookController::class, 'destroyFile'])
        ->name('api.books.files.destroy');
    Route::patch('/books/{book}/progress', [ReadingProgressController::class, 'update'])
        ->name('api.books.progress.update');
    Route::get('/books/{book}/bookmarks', [BookBookmarkController::class, 'index'])
        ->name('api.books.bookmarks.index');
    Route::post('/books/{book}/bookmarks', [BookBookmarkController::class, 'store'])
        ->name('api.books.bookmarks.store');
    Route::delete('/books/{book}/bookmarks/{bookmark}', [BookBookmarkController::class, 'destroy'])
        ->name('api.books.bookmarks.destroy');
    Route::get('/books/{book}/highlights', [BookHighlightController::class, 'index'])
        ->name('api.books.highlights.index');
    Route::post('/books/{book}/highlights', [BookHighlightController::class, 'store'])
        ->name('api.books.highlights.store');
    Route::delete('/books/{book}/highlights/{highlight}', [BookHighlightController::class, 'destroy'])
        ->name('api.books.highlights.destroy');
    Route::post('/books/{book}/reading-sessions', [ReadingSessionController::class, 'store'])
        ->name('api.books.reading-sessions.store');
    Route::apiResource('books', BookController::class);

    Route::apiResource('collections', CollectionController::class);
    Route::post('/collections/{collection}/books', [CollectionController::class, 'addBook'])
        ->name('api.collections.books.store');
    Route::delete('/collections/{collection}/books/{book}', [CollectionController::class, 'removeBook'])
        ->name('api.collections.books.destroy');
    Route::get('/reading-history', [LibraryOverviewController::class, 'history']);
    Route::get('/bookmarks', [LibraryOverviewController::class, 'bookmarks']);
    Route::get('/notes', [LibraryOverviewController::class, 'notes']);
    Route::get('/settings', [LibraryOverviewController::class, 'settings']);

    Route::apiResource('reading-goals', ReadingGoalController::class)
        ->only(['index', 'store', 'destroy']);
});
