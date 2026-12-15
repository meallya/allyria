<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Bookmark;
use App\Models\Collection;
use App\Models\Note;
use App\Models\ReadingSession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LibraryOverviewController extends Controller
{
    public function collections(): JsonResponse
    {
        $collections = Collection::query()
            ->withCount('books')
            ->with(['books' => fn ($query) => $query
                ->select('books.id', 'books.title', 'books.author')
                ->orderBy('title')
                ->limit(4)])
            ->orderBy('name')
            ->get();

        return response()->json($collections);
    }

    public function history(): JsonResponse
    {
        $sessions = ReadingSession::query()
            ->with('book:id,title,author')
            ->latest('started_at')
            ->paginate(25);

        return response()->json($sessions);
    }

    public function bookmarks(): JsonResponse
    {
        $bookmarks = Bookmark::query()
            ->with('book:id,title,author')
            ->latest()
            ->paginate(25);

        return response()->json($bookmarks);
    }

    public function notes(): JsonResponse
    {
        $notes = Note::query()
            ->with('book:id,title,author')
            ->latest()
            ->paginate(25);

        return response()->json($notes);
    }

    public function settings(Request $request): JsonResponse
    {
        return response()->json(
            $request->user()->settings()->orderBy('key')->get(['id', 'key', 'value', 'updated_at']),
        );
    }
}
