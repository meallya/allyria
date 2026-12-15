<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReadingSessionController extends Controller
{
    public function store(Request $request, Book $book): JsonResponse
    {
        $data = $request->validate([
            'started_at' => ['required', 'date'],
            'ended_at' => ['nullable', 'date', 'after_or_equal:started_at'],
            'pages_read' => ['nullable', 'integer', 'min:0'],
            'duration_seconds' => ['required', 'integer', 'min:0', 'max:86400'],
        ]);

        $session = $book->readingSessions()->create($data);

        return response()->json(['data' => $session], 201);
    }
}
