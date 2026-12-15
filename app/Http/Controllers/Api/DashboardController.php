<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookResource;
use App\Http\Resources\ReadingGoalResource;
use App\Models\Book;
use App\Models\ReadingGoal;
use App\Models\ReadingSession;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $weekStart = now()->startOfWeek();
        $weekEnd = now()->endOfWeek();
        $weekStats = ReadingSession::query()
            ->whereBetween('started_at', [$weekStart, $weekEnd])
            ->selectRaw('COUNT(*) as sessions, COALESCE(SUM(pages_read), 0) as pages, COALESCE(SUM(duration_seconds), 0) as seconds')
            ->first();
        $lastReadBookId = ReadingSession::query()->latest('started_at')->value('book_id');
        $lastReadBook = $lastReadBookId
            ? Book::query()
                ->with(['category:id,name', 'genre:id,name', 'progress'])
                ->withMax('readingSessions', 'started_at')
                ->find($lastReadBookId)
            : null;

        $currentlyReading = Book::query()
            ->with(['category:id,name', 'genre:id,name', 'progress'])
            ->withMax('readingSessions', 'started_at')
            ->where('status', 'reading')
            ->orderByDesc('reading_sessions_max_started_at')
            ->orderByDesc('updated_at')
            ->limit(4)
            ->get();

        $activeGoals = ReadingGoal::query()
            ->where(fn ($query) => $query->whereNull('starts_at')->orWhereDate('starts_at', '<=', today()))
            ->where(fn ($query) => $query->whereNull('ends_at')->orWhereDate('ends_at', '>=', today()))
            ->orderBy('ends_at')
            ->limit(3)
            ->get();

        return response()->json([
            'counts' => [
                'total_books' => Book::count(),
                'want_to_read' => Book::where('status', 'want_to_read')->count(),
                'currently_reading' => Book::where('status', 'reading')->count(),
                'completed' => Book::where('status', 'completed')->count(),
            ],
            'currently_reading' => BookResource::collection($currentlyReading)->resolve(),
            'last_read' => $lastReadBook ? (new BookResource($lastReadBook))->resolve() : null,
            'recently_added' => BookResource::collection(
                Book::with(['category:id,name', 'genre:id,name', 'progress'])
                    ->latest()
                    ->limit(4)
                    ->get(),
            )->resolve(),
            'recently_completed' => BookResource::collection(
                Book::with(['category:id,name', 'genre:id,name', 'progress'])
                    ->whereNotNull('completed_at')
                    ->orderByDesc('completed_at')
                    ->limit(4)
                    ->get(),
            )->resolve(),
            'reading_stats' => [
                'week_sessions' => (int) $weekStats->sessions,
                'week_pages' => (int) $weekStats->pages,
                'week_minutes' => (int) floor($weekStats->seconds / 60),
            ],
            'reading_goals' => ReadingGoalResource::collection($activeGoals)->resolve(),
        ]);
    }
}
