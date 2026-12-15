<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\BookHighlight;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class BookHighlightController extends Controller
{
    public function index(Book $book): JsonResponse
    {
        return response()->json([
            'data' => $book->highlights()->latest()->get()->map(fn (BookHighlight $highlight) => $this->toArray($highlight)),
        ]);
    }

    public function store(Request $request, Book $book): JsonResponse
    {
        $data = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'location' => ['required', 'string', 'max:2048'],
            'start_offset' => ['nullable', 'integer', 'min:0'],
            'end_offset' => ['nullable', 'integer', 'gt:start_offset'],
            'text' => ['required', 'string', 'max:10000'],
            'color' => ['required', 'string', 'in:#d9c6a1,#c8d8c0,#d9c8dc,#edc7bd'],
        ]);
        $data['selected_text'] = $data['text'];
        unset($data['text']);

        if (preg_match('/^offset:(\d+)-(\d+)$/', $data['location'], $matches)) {
            $data['start_offset'] ??= (int) $matches[1];
            $data['end_offset'] ??= (int) $matches[2];
        } elseif (preg_match('/^pdf-page:(\d+):(\d+)-(\d+)$/', $data['location'], $matches)) {
            $data['page'] ??= (int) $matches[1];
            $data['start_offset'] ??= (int) $matches[2];
            $data['end_offset'] ??= (int) $matches[3];
        }

        $highlight = $book->highlights()->create($data);

        return response()->json(['data' => $this->toArray($highlight)], 201);
    }

    public function destroy(Book $book, BookHighlight $highlight): Response
    {
        abort_unless($highlight->book_id === $book->id, 404);

        $highlight->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function toArray(BookHighlight $highlight): array
    {
        return [
            'id' => $highlight->id,
            'book_id' => $highlight->book_id,
            'page' => $highlight->page,
            'location' => $highlight->location,
            'start_offset' => $highlight->start_offset,
            'end_offset' => $highlight->end_offset,
            'text' => $highlight->selected_text,
            'color' => $highlight->color,
            'created_at' => $highlight->created_at,
        ];
    }
}
