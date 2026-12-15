<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReadingGoalResource;
use App\Models\ReadingGoal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ReadingGoalController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return ReadingGoalResource::collection(
            ReadingGoal::query()->latest()->paginate(20),
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'target_books' => ['nullable', 'required_without:target_pages', 'integer', 'min:1', 'max:1000'],
            'target_pages' => ['nullable', 'required_without:target_books', 'integer', 'min:1', 'max:1000000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $goal = ReadingGoal::create($data);

        return (new ReadingGoalResource($goal))->response()->setStatusCode(201);
    }

    public function destroy(ReadingGoal $readingGoal): Response
    {
        $readingGoal->delete();

        return response()->noContent();
    }
}
