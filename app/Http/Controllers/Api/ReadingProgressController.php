<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReadingProgressController extends Controller
{
    public function update(Request $request, Book $book): JsonResponse
    {
        $data = $request->validate([
            'current_page' => ['required', 'integer', 'min:0'],
            'total_pages' => ['nullable', 'integer', 'min:1'],
            'location' => ['nullable', 'string', 'max:2048'],
        ]);

        $progress = DB::transaction(function () use ($book, $data) {
            $progress = $book->progress()->updateOrCreate([], $data);

            if ($book->status === 'want_to_read') {
                $book->update(['status' => 'reading']);
            }

            return $progress;
        });

        return response()->json([
            'data' => [
                'current_page' => $progress->current_page,
                'total_pages' => $progress->total_pages,
                'location' => $progress->location,
                'updated_at' => $progress->updated_at,
            ],
        ]);
    }
}
