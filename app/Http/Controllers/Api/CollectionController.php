<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CollectionController extends Controller
{
    public function index(): JsonResponse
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

    public function store(Request $request): JsonResponse
    {
        $collection = Collection::create($this->validatedData($request));

        return response()->json($this->collectionData($collection), 201);
    }

    public function show(Collection $collection): JsonResponse
    {
        return response()->json($this->collectionData($collection, true));
    }

    public function update(Request $request, Collection $collection): JsonResponse
    {
        $collection->update($this->validatedData($request, $collection));

        return response()->json($this->collectionData($collection->refresh()));
    }

    public function destroy(Collection $collection): Response
    {
        $collection->delete();

        return response()->noContent();
    }

    public function addBook(Request $request, Collection $collection): JsonResponse
    {
        $data = $request->validate([
            'book_id' => ['required', 'integer', 'exists:books,id'],
        ]);

        $collection->books()->syncWithoutDetaching([$data['book_id']]);

        return response()->json($this->collectionData($collection->refresh()));
    }

    public function removeBook(Collection $collection, Book $book): Response
    {
        $collection->books()->detach($book->id);

        return response()->noContent();
    }

    private function validatedData(Request $request, ?Collection $collection = null): array
    {
        $required = $collection ? ['sometimes', 'required'] : ['required'];

        return $request->validate([
            'name' => [...$required, 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);
    }

    private function collectionData(Collection $collection, bool $allBooks = false): array
    {
        $books = $collection->books()
            ->select('books.id', 'books.title', 'books.author')
            ->orderBy('title');

        if (!$allBooks) {
            $books->limit(4);
        }

        return [
            'id' => $collection->id,
            'name' => $collection->name,
            'description' => $collection->description,
            'books_count' => $collection->books()->count(),
            'books' => $books->get(),
            'created_at' => $collection->created_at,
            'updated_at' => $collection->updated_at,
        ];
    }
}
