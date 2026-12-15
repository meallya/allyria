<?php

namespace App\Http\Resources;

use App\Models\Book;
use App\Models\ReadingGoal;
use App\Models\ReadingSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReadingGoalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var ReadingGoal $goal */
        $goal = $this->resource;

        $completedBooks = Book::query()
            ->where('status', 'completed')
            ->whereNotNull('completed_at')
            ->when($goal->starts_at, fn ($query) => $query->whereDate('completed_at', '>=', $goal->starts_at))
            ->when($goal->ends_at, fn ($query) => $query->whereDate('completed_at', '<=', $goal->ends_at))
            ->count();

        $pagesRead = ReadingSession::query()
            ->when($goal->starts_at, fn ($query) => $query->whereDate('started_at', '>=', $goal->starts_at))
            ->when($goal->ends_at, fn ($query) => $query->whereDate('started_at', '<=', $goal->ends_at))
            ->sum('pages_read');

        $target = $goal->target_books ?? $goal->target_pages;
        $current = $goal->target_books !== null ? $completedBooks : $pagesRead;

        return [
            'id' => $goal->id,
            'title' => $goal->title,
            'target_books' => $goal->target_books,
            'target_pages' => $goal->target_pages,
            'starts_at' => $goal->starts_at,
            'ends_at' => $goal->ends_at,
            'progress' => [
                'current' => $current,
                'target' => $target,
                'percent' => $target > 0 ? min(100, (int) round($current / $target * 100)) : 0,
            ],
        ];
    }
}
