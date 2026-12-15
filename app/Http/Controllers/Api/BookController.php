<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookResource;
use App\Models\Book;
use App\Models\BookFile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class BookController extends Controller
{
    public function import(Request $request): JsonResponse
    {
        $request->validate([
            'book_file' => ['required', 'file', 'extensions:pdf,epub,txt', 'max:34816'],
            'title' => ['nullable', 'string', 'max:255'],
        ]);

        /** @var UploadedFile $bookFile */
        $bookFile = $request->file('book_file');
        $extension = strtolower($bookFile->getClientOriginalExtension());
        $filename = basename(str_replace('\\', '/', $bookFile->getClientOriginalName()));
        $fallbackTitle = trim(pathinfo($filename, PATHINFO_FILENAME));
        $title = trim((string) $request->input('title', ''));

        if ($title === '') {
            if ($fallbackTitle === '') {
                throw ValidationException::withMessages([
                    'book_file' => ['The uploaded file must have a usable filename.'],
                ]);
            }

            $title = $fallbackTitle;
        }

        $request->merge([
            'title' => $title,
            'status' => $request->input('status') ?: 'want_to_read',
            'format' => $request->input('format') ?: strtoupper($extension),
        ]);

        return $this->store($request);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'genre_id' => ['nullable', 'integer', 'exists:categories,id'],
            'status' => ['nullable', Rule::in(['want_to_read', 'reading', 'completed'])],
            'sort' => ['nullable', Rule::in(['title', 'author', 'created_at', 'published_year', 'last_read'])],
            'direction' => ['nullable', Rule::in(['asc', 'desc'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);
        $sort = $filters['sort'] ?? 'created_at';
        $sortColumn = $sort === 'last_read' ? 'reading_sessions_max_started_at' : $sort;

        $books = Book::query()
            ->with(['category:id,name', 'genre:id,name', 'progress', 'files'])
            ->when($sort === 'last_read', fn (Builder $query) => $query->withMax('readingSessions', 'started_at'))
            ->when($filters['q'] ?? null, function (Builder $query, string $search): void {
                $query->where(function (Builder $query) use ($search): void {
                    $query->where('title', 'like', "%{$search}%")
                        ->orWhere('author', 'like', "%{$search}%")
                        ->orWhere('isbn', 'like', "%{$search}%");
                });
            })
            ->when($filters['category_id'] ?? null, fn (Builder $query, int $id) => $query->where('category_id', $id))
            ->when($filters['genre_id'] ?? null, fn (Builder $query, int $id) => $query->where('genre_id', $id))
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->orderBy($sortColumn, $filters['direction'] ?? 'desc')
            ->paginate($filters['per_page'] ?? 24)
            ->withQueryString();

        return BookResource::collection($books);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validatedData($request);
        $cover = $data['cover'] ?? null;
        $bookFile = $data['book_file'] ?? null;
        unset($data['cover'], $data['book_file']);

        $data['completed_at'] = $data['status'] === 'completed' ? now() : null;

        $storedPaths = [];

        try {
            if ($cover) {
                $data['cover_path'] = $this->storePrivateFile($cover, 'covers');
                $storedPaths[] = $data['cover_path'];
            }

            $bookFilePath = $bookFile ? $this->storePrivateFile($bookFile, 'books') : null;
            if ($bookFilePath) {
                $storedPaths[] = $bookFilePath;
            }

            $book = DB::transaction(function () use ($data, $bookFile, $bookFilePath): Book {
                $book = Book::create($data);

                if ($bookFile && $bookFilePath) {
                    $this->createBookFile($book, $bookFile, $bookFilePath);
                }

                return $book;
            });
        } catch (Throwable $exception) {
            foreach ($storedPaths as $path) {
                Storage::disk('book-files')->delete($path);
            }

            throw $exception;
        }

        return (new BookResource($book->load(['category:id,name', 'genre:id,name', 'progress', 'files'])))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Book $book): BookResource
    {
        return new BookResource($book->load(['category:id,name', 'genre:id,name', 'progress', 'files']));
    }

    public function update(Request $request, Book $book): BookResource
    {
        $data = $this->validatedData($request, $book);
        $cover = $data['cover'] ?? null;
        $bookFile = $data['book_file'] ?? null;
        $removeCover = (bool) ($data['remove_cover'] ?? false);
        unset($data['cover'], $data['book_file'], $data['remove_cover']);

        $oldCover = $book->cover_path;
        $storedPaths = [];
        $newCover = null;

        try {
            if ($cover) {
                $newCover = $this->storePrivateFile($cover, 'covers');
                $storedPaths[] = $newCover;
                $data['cover_path'] = $newCover;
            } elseif ($removeCover) {
                $data['cover_path'] = null;
            }

            $bookFilePath = $bookFile ? $this->storePrivateFile($bookFile, 'books') : null;
            if ($bookFilePath) {
                $storedPaths[] = $bookFilePath;
            }

            if (($data['status'] ?? $book->status) === 'completed') {
                $data['completed_at'] = $book->status === 'completed'
                    ? $book->completed_at
                    : now();
            } elseif (isset($data['status'])) {
                $data['completed_at'] = null;
            }

            DB::transaction(function () use ($book, $data, $bookFile, $bookFilePath): void {
                $book->update($data);

                if ($bookFile && $bookFilePath) {
                    $this->createBookFile($book, $bookFile, $bookFilePath);
                }
            });
        } catch (Throwable $exception) {
            foreach ($storedPaths as $path) {
                Storage::disk('book-files')->delete($path);
            }

            throw $exception;
        }

        if (($newCover || $removeCover) && $oldCover) {
            Storage::disk('book-files')->delete($oldCover);
        }

        return new BookResource($book->refresh()->load(['category:id,name', 'genre:id,name', 'progress', 'files']));
    }

    public function destroy(Book $book): Response
    {
        $coverPath = $book->cover_path;
        $filePaths = $book->files()->get(['disk', 'path']);

        $book->delete();

        foreach ($filePaths as $file) {
            Storage::disk($file->disk)->delete($file->path);
        }

        if ($coverPath) {
            Storage::disk('book-files')->delete($coverPath);
        }

        return response()->noContent();
    }

    public function downloadFile(Book $book, BookFile $file): Response
    {
        abort_unless($file->book_id === $book->id && $file->disk === 'book-files', 404);
        abort_unless(Storage::disk('book-files')->exists($file->path), 404);

        return Storage::disk('book-files')->download(
            $file->path,
            $file->original_name,
            ['Content-Type' => $file->mime_type ?: 'application/octet-stream'],
        );
    }

    public function destroyFile(Book $book, BookFile $file): Response
    {
        abort_unless($file->book_id === $book->id && $file->disk === 'book-files', 404);

        $path = $file->path;
        $file->delete();
        Storage::disk('book-files')->delete($path);

        return response()->noContent();
    }

    public function cover(Book $book): Response
    {
        abort_unless(
            $book->cover_path && Storage::disk('book-files')->exists($book->cover_path),
            404,
        );

        return Storage::disk('book-files')->response($book->cover_path);
    }

    private function validatedData(Request $request, ?Book $book = null): array
    {
        $optional = $book ? ['sometimes', 'nullable'] : ['nullable'];
        $required = $book ? ['sometimes', 'required'] : ['required'];

        $data = $request->validate([
            'title' => [...$required, 'string', 'max:255'],
            'author' => [...$optional, 'string', 'max:255'],
            'isbn' => [
                ...$optional,
                'string',
                'max:32',
                Rule::unique('books', 'isbn')->ignore($book?->id),
            ],
            'publisher' => [...$optional, 'string', 'max:255'],
            'published_year' => [...$optional, 'integer', 'min:0', 'max:9999'],
            'language' => [...$optional, 'string', 'max:10'],
            'format' => [...$optional, 'string', 'max:30'],
            'genre_text' => [...$optional, 'string', 'max:255'],
            'description' => [...$optional, 'string', 'max:10000'],
            'category_id' => [
                ...$optional,
                'nullable',
                'integer',
                Rule::exists('categories', 'id')->where('kind', 'category'),
            ],
            'genre_id' => [
                ...$optional,
                'nullable',
                'integer',
                Rule::exists('categories', 'id')->where('kind', 'genre'),
            ],
            'status' => [...$required, Rule::in(['want_to_read', 'reading', 'completed'])],
            'cover' => [...$optional, 'image', 'mimes:jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:5120'],
            'remove_cover' => ['sometimes', 'boolean'],
            'book_file' => [...$optional, 'file', 'extensions:pdf,epub,txt', 'max:34816'],
        ]);

        if (($data['book_file'] ?? null) instanceof UploadedFile) {
            $this->validateBookFileContent($data['book_file']);
        }

        return $data;
    }

    private function validateBookFileContent(UploadedFile $file): void
    {
        $extension = strtolower($file->getClientOriginalExtension());
        $mimeType = $file->getMimeType();
        $path = $file->getRealPath();

        if ($extension === 'pdf') {
            $handle = fopen($path, 'rb');
            $signature = $handle ? fread($handle, 5) : false;
            if ($handle) {
                fclose($handle);
            }

            $valid = $mimeType === 'application/pdf' && $signature === '%PDF-';
        } elseif ($extension === 'txt') {
            $valid = $mimeType === 'text/plain' && $this->containsNoNullBytes($path);
        } else {
            $valid = $this->isValidEpub($path, $mimeType);
        }

        if (!$valid) {
            throw ValidationException::withMessages([
                'book_file' => ['Upload a valid PDF, EPUB, or plain-text TXT file.'],
            ]);
        }
    }

    private function containsNoNullBytes(string $path): bool
    {
        $handle = fopen($path, 'rb');
        if (!$handle) {
            return false;
        }

        try {
            while (!feof($handle)) {
                if (str_contains(fread($handle, 8192), "\0")) {
                    return false;
                }
            }
        } finally {
            fclose($handle);
        }

        return true;
    }

    private function isValidEpub(string $path, ?string $mimeType): bool
    {
        if (!class_exists(\ZipArchive::class)) {
            throw new RuntimeException('EPUB uploads require the PHP ZipArchive extension.');
        }

        if (!in_array($mimeType, ['application/epub+zip', 'application/zip', 'application/octet-stream'], true)) {
            return false;
        }

        $archive = new \ZipArchive();
        if ($archive->open($path) !== true) {
            return false;
        }

        try {
            $mimetype = $archive->statName('mimetype');
            $container = $archive->statName('META-INF/container.xml');

            return $archive->numFiles >= 2
                && $archive->numFiles <= 20000
                && $archive->getNameIndex(0) === 'mimetype'
                && $mimetype !== false
                && $mimetype['size'] === 20
                && $mimetype['comp_method'] === \ZipArchive::CM_STORE
                && $archive->getFromName('mimetype') === 'application/epub+zip'
                && $container !== false
                && $container['size'] <= 1048576
                && $archive->getFromName('META-INF/container.xml') !== false;
        } finally {
            $archive->close();
        }
    }

    private function storePrivateFile(UploadedFile $file, string $directory): string
    {
        $path = $file->store($directory, 'book-files');
        if (!is_string($path) || $path === '') {
            throw new RuntimeException('The private file could not be stored.');
        }

        return $path;
    }

    private function createBookFile(Book $book, UploadedFile $file, string $path): void
    {
        BookFile::create([
            'book_id' => $book->id,
            'disk' => 'book-files',
            'path' => $path,
            'original_name' => mb_substr(basename(str_replace('\\', '/', $file->getClientOriginalName())), 0, 255),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
        ]);
    }
}
