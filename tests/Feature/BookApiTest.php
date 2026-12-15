<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\BookFile;
use App\Models\Category;
use App\Models\ReadingGoal;
use App\Models\ReadingSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

class BookApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_create_filter_update_and_delete_books(): void
    {
        $this->actingAsLibraryOwner();

        $category = Category::create([
            'name' => 'Fiction',
            'slug' => 'fiction',
            'kind' => 'category',
        ]);
        $genre = Category::create([
            'name' => 'Literary',
            'slug' => 'literary',
            'kind' => 'genre',
        ]);

        $created = $this->postJson('/api/books', [
            'title' => 'The Quiet Shore',
            'author' => 'A. Rowan',
            'category_id' => $category->id,
            'genre_id' => $genre->id,
            'status' => 'reading',
        ])->assertCreated()
            ->assertJsonPath('data.title', 'The Quiet Shore')
            ->assertJsonPath('data.category.name', 'Fiction')
            ->assertJsonPath('data.genre.name', 'Literary');

        $bookId = $created->json('data.id');

        $this->getJson('/api/books?q=Quiet&status=reading')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $bookId);

        $updated = $this->patchJson("/api/books/{$bookId}", [
            'status' => 'completed',
        ])->assertOk()
            ->assertJsonPath('data.status', 'completed');
        $this->assertNotNull($updated->json('data.completed_at'));

        $book = Book::findOrFail($bookId);
        $book->progress()->create(['current_page' => 8, 'total_pages' => 100]);

        Storage::fake('book-files');
        $filePath = 'books/private-copy.epub';
        Storage::disk('book-files')->put($filePath, 'private book file');
        $book->files()->create([
            'disk' => 'book-files',
            'path' => $filePath,
            'original_name' => 'private-copy.epub',
            'mime_type' => 'application/epub+zip',
            'size_bytes' => 17,
        ]);

        $this->deleteJson("/api/books/{$bookId}")->assertNoContent();

        $this->assertDatabaseMissing('books', ['id' => $bookId]);
        $this->assertDatabaseMissing('reading_progress', ['book_id' => $bookId]);
        $this->assertDatabaseMissing('book_files', ['book_id' => $bookId]);
        Storage::disk('book-files')->assertMissing($filePath);
    }

    public function test_book_validation_rejects_unknown_status_and_cross_kind_categories(): void
    {
        $this->actingAsLibraryOwner();
        $genre = Category::create([
            'name' => 'Poetry',
            'slug' => 'poetry',
            'kind' => 'genre',
        ]);

        $this->postJson('/api/books', [
            'title' => 'A Book',
            'status' => 'reading-now',
            'category_id' => $genre->id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['status', 'category_id']);
    }

    public function test_dashboard_uses_saved_books_sessions_and_goal_progress(): void
    {
        $this->actingAsLibraryOwner();

        $completedBook = Book::create([
            'title' => 'The Last Page',
            'status' => 'completed',
            'completed_at' => now(),
        ]);
        ReadingSession::create([
            'book_id' => $completedBook->id,
            'started_at' => now(),
            'ended_at' => now()->addMinutes(30),
            'pages_read' => 14,
            'duration_seconds' => 1800,
        ]);
        ReadingGoal::create([
            'title' => 'A dozen pages',
            'target_pages' => 100,
        ]);

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('counts.total_books', 1)
            ->assertJsonPath('counts.completed', 1)
            ->assertJsonPath('last_read.title', 'The Last Page')
            ->assertJsonPath('reading_stats.week_pages', 14)
            ->assertJsonPath('reading_stats.week_minutes', 30)
            ->assertJsonPath('reading_goals.0.progress.current', 14)
            ->assertJsonPath('reading_goals.0.progress.percent', 14);
    }

    public function test_cover_is_served_only_through_authenticated_route(): void
    {
        Storage::fake('book-files');
        $book = Book::create([
            'title' => 'Private cover',
            'status' => 'want_to_read',
            'cover_path' => 'covers/private-cover.jpg',
        ]);
        Storage::disk('book-files')->put($book->cover_path, 'cover bytes');

        $this->getJson("/api/books/{$book->id}/cover")->assertUnauthorized();

        $this->actingAsLibraryOwner();
        $this->get("/api/books/{$book->id}/cover")->assertOk();
    }

    public function test_owner_can_upload_pdf_epub_and_txt_files_to_private_storage(): void
    {
        $this->actingAsLibraryOwner();
        Storage::fake('book-files');

        $uploads = [
            ['title' => 'A PDF book', 'file' => UploadedFile::fake()->createWithContent('book.pdf', "%PDF-1.7\nsample")],
            ['title' => 'A text book', 'file' => UploadedFile::fake()->createWithContent('book.txt', 'plain text book')],
            ['title' => 'An EPUB book', 'file' => UploadedFile::fake()->createWithContent('book.epub', $this->epubContent())],
        ];

        foreach ($uploads as $upload) {
            $response = $this->post('/api/books', [
                'title' => $upload['title'],
                'status' => 'want_to_read',
                'book_file' => $upload['file'],
            ], ['Accept' => 'application/json'])
                ->assertCreated()
                ->assertJsonPath('data.files.0.original_name', $upload['file']->getClientOriginalName());

            $file = BookFile::where('book_id', $response->json('data.id'))->firstOrFail();
            $this->assertSame('book-files', $file->disk);
            Storage::disk('book-files')->assertExists($file->path);
        }
    }

    public function test_book_upload_rejects_mismatched_content_and_oversized_files(): void
    {
        $this->actingAsLibraryOwner();
        Storage::fake('book-files');

        $this->post('/api/books', [
            'title' => 'Not a PDF',
            'status' => 'want_to_read',
            'book_file' => UploadedFile::fake()->createWithContent('not-a-pdf.pdf', 'plain text'),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['book_file']);

        $this->post('/api/books', [
            'title' => 'Too large',
            'status' => 'want_to_read',
            'book_file' => UploadedFile::fake()->create('oversized.txt', 34817, 'text/plain'),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['book_file']);

        $this->assertDatabaseCount('books', 0);
    }

    public function test_book_cover_can_be_replaced_or_removed_and_cover_svg_is_rejected(): void
    {
        $this->actingAsLibraryOwner();
        Storage::fake('book-files');

        $response = $this->post('/api/books', [
            'title' => 'Cover test',
            'status' => 'want_to_read',
            'cover' => UploadedFile::fake()->createWithContent(
                'cover.png',
                base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='),
            ),
        ], ['Accept' => 'application/json'])->assertCreated();

        $book = Book::findOrFail($response->json('data.id'));
        $oldCoverPath = $book->cover_path;
        Storage::disk('book-files')->assertExists($oldCoverPath);

        $this->patchJson("/api/books/{$book->id}", ['remove_cover' => true])
            ->assertOk()
            ->assertJsonPath('data.cover_url', null);
        Storage::disk('book-files')->assertMissing($oldCoverPath);

        $this->post('/api/books', [
            'title' => 'SVG cover',
            'status' => 'want_to_read',
            'cover' => UploadedFile::fake()->createWithContent('cover.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['cover']);
    }

    public function test_private_book_file_download_and_deletion_are_scoped_to_its_book(): void
    {
        Storage::fake('book-files');
        $book = Book::create(['title' => 'Private file', 'status' => 'want_to_read']);
        $otherBook = Book::create(['title' => 'Other book', 'status' => 'want_to_read']);
        $path = 'books/private.txt';
        Storage::disk('book-files')->put($path, 'private text');
        $file = $book->files()->create([
            'disk' => 'book-files',
            'path' => $path,
            'original_name' => 'private.txt',
            'mime_type' => 'text/plain',
            'size_bytes' => 12,
        ]);

        $this->get("/api/books/{$book->id}/files/{$file->id}", ['Accept' => 'application/json'])
            ->assertUnauthorized();

        $this->actingAsLibraryOwner();
        $this->get("/api/books/{$otherBook->id}/files/{$file->id}")->assertNotFound();
        $this->get("/api/books/{$book->id}/files/{$file->id}")
            ->assertOk()
            ->assertHeader('content-disposition', 'attachment; filename=private.txt');
        $this->deleteJson("/api/books/{$book->id}/files/{$file->id}")->assertNoContent();

        Storage::disk('book-files')->assertMissing($path);
        $this->assertDatabaseMissing('book_files', ['id' => $file->id]);
    }

    public function test_smart_import_uses_extracted_metadata_or_filename_fallback(): void
    {
        $this->actingAsLibraryOwner();
        Storage::fake('book-files');

        $fallback = $this->post('/api/books/import', [
            'book_file' => UploadedFile::fake()->createWithContent('quiet-shore.pdf', "%PDF-1.7\nsample"),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'quiet-shore')
            ->assertJsonPath('data.status', 'want_to_read')
            ->assertJsonPath('data.format', 'PDF');

        $bookId = $fallback->json('data.id');
        $file = BookFile::where('book_id', $bookId)->firstOrFail();
        $this->assertSame('quiet-shore.pdf', $file->original_name);
        Storage::disk('book-files')->assertExists($file->path);

        $this->post('/api/books/import', [
            'title' => 'The Quiet Shore',
            'author' => 'A. Rowan',
            'publisher' => 'Small Press',
            'published_year' => 2024,
            'language' => 'en',
            'genre_text' => 'Literary Fiction',
            'description' => 'Extracted metadata only.',
            'book_file' => UploadedFile::fake()->createWithContent('scan.txt', 'plain text'),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'The Quiet Shore')
            ->assertJsonPath('data.author', 'A. Rowan')
            ->assertJsonPath('data.publisher', 'Small Press')
            ->assertJsonPath('data.published_year', 2024)
            ->assertJsonPath('data.language', 'en')
            ->assertJsonPath('data.genre_text', 'Literary Fiction')
            ->assertJsonPath('data.format', 'TXT');
    }

    public function test_smart_import_rejects_unsupported_extensions(): void
    {
        $this->actingAsLibraryOwner();

        $this->post('/api/books/import', [
            'book_file' => UploadedFile::fake()->create('book.mobi', 10, 'application/octet-stream'),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['book_file']);

        $this->assertDatabaseCount('books', 0);
    }

    public function test_smart_import_requires_authentication(): void
    {
        $this->post('/api/books/import', [
            'book_file' => UploadedFile::fake()->createWithContent('book.txt', 'private'),
        ], ['Accept' => 'application/json'])->assertUnauthorized();
    }

    public function test_reader_can_save_resume_location_bookmarks_and_a_real_session(): void
    {
        $this->actingAsLibraryOwner();
        $book = Book::create([
            'title' => 'A Reader Test',
            'status' => 'want_to_read',
        ]);

        $this->patchJson("/api/books/{$book->id}/progress", [
            'current_page' => 12,
            'total_pages' => 220,
            'location' => 'epubcfi(/6/12!/4/2/1:0)',
        ])->assertOk()
            ->assertJsonPath('data.current_page', 12)
            ->assertJsonPath('data.total_pages', 220)
            ->assertJsonPath('data.location', 'epubcfi(/6/12!/4/2/1:0)');
        $this->getJson("/api/books/{$book->id}")
            ->assertOk()
            ->assertJsonPath('data.progress.location', 'epubcfi(/6/12!/4/2/1:0)');
        $this->assertDatabaseHas('books', ['id' => $book->id, 'status' => 'reading']);

        $bookmark = $this->postJson("/api/books/{$book->id}/bookmarks", [
            'location' => 'epubcfi(/6/12!/4/2/1:0)',
            'label' => 'A favorite passage',
        ])->assertCreated()
            ->assertJsonPath('data.label', 'A favorite passage')
            ->assertJsonPath('data.location', 'epubcfi(/6/12!/4/2/1:0)');

        $bookmarkId = $bookmark->json('data.id');
        $this->getJson("/api/books/{$book->id}/bookmarks")
            ->assertOk()
            ->assertJsonPath('data.0.id', $bookmarkId);
        $this->deleteJson("/api/books/{$book->id}/bookmarks/{$bookmarkId}")
            ->assertNoContent();

        $startedAt = now()->subMinutes(8);
        $this->postJson("/api/books/{$book->id}/reading-sessions", [
            'started_at' => $startedAt->toISOString(),
            'ended_at' => now()->toISOString(),
            'pages_read' => 9,
            'duration_seconds' => 480,
        ])->assertCreated()
            ->assertJsonPath('data.pages_read', 9)
            ->assertJsonPath('data.duration_seconds', 480);

        $olderBook = Book::create([
            'title' => 'An Older Read',
            'status' => 'reading',
        ]);
        ReadingSession::create([
            'book_id' => $olderBook->id,
            'started_at' => now()->subHours(2),
            'ended_at' => now()->subHours(2)->addMinutes(10),
            'pages_read' => 3,
            'duration_seconds' => 600,
        ]);

        $this->getJson('/api/books?sort=last_read&direction=desc')
            ->assertOk()
            ->assertJsonPath('data.0.id', $book->id);

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('reading_stats.week_sessions', 2)
            ->assertJsonPath('reading_stats.week_pages', 12)
            ->assertJsonPath('reading_stats.week_minutes', 18);
    }

    public function test_book_highlights_are_persisted_scoped_and_deleted_independently_of_progress(): void
    {
        $this->actingAsLibraryOwner();
        $book = Book::create([
            'title' => 'A Highlight Test',
            'status' => 'reading',
        ]);

        $highlight = $this->postJson("/api/books/{$book->id}/highlights", [
            'text' => 'A memorable passage',
            'location' => 'offset:24-43',
            'page' => 1,
            'color' => '#d9c6a1',
        ])->assertCreated()
            ->assertJsonPath('data.text', 'A memorable passage')
            ->assertJsonPath('data.location', 'offset:24-43')
            ->assertJsonPath('data.start_offset', 24)
            ->assertJsonPath('data.end_offset', 43)
            ->assertJsonPath('data.color', '#d9c6a1');

        $highlightId = $highlight->json('data.id');
        $this->getJson("/api/books/{$book->id}/highlights")
            ->assertOk()
            ->assertJsonPath('data.0.id', $highlightId);

        $this->patchJson("/api/books/{$book->id}/progress", [
            'current_page' => 2,
            'total_pages' => 9,
            'location' => 'offset:90',
        ])->assertOk();

        $this->assertDatabaseHas('book_highlights', [
            'id' => $highlightId,
            'book_id' => $book->id,
            'start_offset' => 24,
            'end_offset' => 43,
        ]);

        $this->deleteJson("/api/books/{$book->id}/highlights/{$highlightId}")
            ->assertNoContent();
        $this->assertDatabaseMissing('book_highlights', ['id' => $highlightId]);
        $this->assertDatabaseHas('reading_progress', ['book_id' => $book->id, 'location' => 'offset:90']);
    }

    private function epubContent(): string
    {
        $path = tempnam(sys_get_temp_dir(), 'allyria-epub-');
        $archive = new ZipArchive;
        $archive->open($path, ZipArchive::OVERWRITE);
        $archive->addFromString('mimetype', 'application/epub+zip');
        $archive->setCompressionName('mimetype', ZipArchive::CM_STORE);
        $archive->addFromString('META-INF/container.xml', '<container/>');
        $archive->close();

        try {
            return file_get_contents($path);
        } finally {
            unlink($path);
        }
    }
}
