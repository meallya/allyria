<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            Category::query()->orderBy('name')->get(['id', 'name', 'slug', 'kind']),
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
            'kind' => ['required', Rule::in(['category', 'genre'])],
        ]);

        $slug = Str::slug($data['name']);
        if (Category::where('slug', $slug)->exists()) {
            throw ValidationException::withMessages([
                'name' => ['A category or genre with a similar name already exists.'],
            ]);
        }

        $category = Category::create([
            ...$data,
            'slug' => $slug,
        ]);

        return response()->json($category->only(['id', 'name', 'slug', 'kind']), 201);
    }
}
