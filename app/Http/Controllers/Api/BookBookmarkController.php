<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Bookmark;
use App\Models\Book;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class BookBookmarkController extends Controller
{
    public function index(Book $book): JsonResponse
    {
        return response()->json([
            'data' => $book->bookmarks()->latest()->get(),
        ]);
    }

    public function store(Request $request, Book $book): JsonResponse
    {
        $data = $request->validate([
            'page' => ['nullable', 'integer', 'min:0'],
            'location' => ['nullable', 'string', 'max:2048'],
            'label' => ['nullable', 'string', 'max:255'],
            'excerpt' => ['nullable', 'string', 'max:10000'],
        ]);

        if (($data['page'] ?? null) === null && empty($data['location'])) {
            throw ValidationException::withMessages([
                'location' => ['A page number or reading location is required.'],
            ]);
        }

        $bookmark = $book->bookmarks()->create($data);

        return response()->json(['data' => $bookmark], 201);
    }

    public function destroy(Book $book, Bookmark $bookmark): Response
    {
        abort_unless($bookmark->book_id === $book->id, 404);

        $bookmark->delete();

        return response()->noContent();
    }
}
