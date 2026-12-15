<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'author' => $this->author,
            'isbn' => $this->isbn,
            'publisher' => $this->publisher,
            'published_year' => $this->published_year,
            'language' => $this->language,
            'format' => $this->format,
            'genre_text' => $this->genre_text,
            'description' => $this->description,
            'status' => $this->status,
            'completed_at' => $this->completed_at,
            'category' => $this->whenLoaded('category', fn () => $this->category
                ? ['id' => $this->category->id, 'name' => $this->category->name]
                : null),
            'genre' => $this->whenLoaded('genre', fn () => $this->genre
                ? ['id' => $this->genre->id, 'name' => $this->genre->name]
                : null),
            'progress' => $this->whenLoaded('progress', fn () => $this->progress
                ? [
                    'current_page' => $this->progress->current_page,
                    'total_pages' => $this->progress->total_pages,
                    'location' => $this->progress->location,
                ]
                : null),
            'files' => $this->whenLoaded('files', fn () => $this->files->map(fn ($file) => [
                'id' => $file->id,
                'original_name' => $file->original_name,
                'mime_type' => $file->mime_type,
                'size_bytes' => $file->size_bytes,
                'download_url' => "/api/books/{$this->id}/files/{$file->id}",
                'created_at' => $file->created_at,
            ])),
            'cover_url' => $this->cover_path
                ? "/api/books/{$this->id}/cover"
                : null,
            'last_read_at' => $this->reading_sessions_max_started_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
