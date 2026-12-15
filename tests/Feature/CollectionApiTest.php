<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\Collection;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CollectionApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_manage_collections_and_membership_without_deleting_books(): void
    {
        $this->actingAsLibraryOwner();
        $book = Book::create(['title' => 'A saved book', 'status' => 'want_to_read']);

        $created = $this->postJson('/api/collections', [
            'name' => 'Quiet evenings',
            'description' => 'Books for slow afternoons.',
        ])->assertCreated()
            ->assertJsonPath('name', 'Quiet evenings')
            ->assertJsonPath('books_count', 0);

        $collectionId = $created->json('id');

        $this->postJson("/api/collections/{$collectionId}/books", ['book_id' => $book->id])
            ->assertOk()
            ->assertJsonPath('books_count', 1)
            ->assertJsonPath('books.0.id', $book->id);

        $this->getJson('/api/collections')
            ->assertOk()
            ->assertJsonPath('0.books_count', 1);

        $this->patchJson("/api/collections/{$collectionId}", [
            'name' => 'Evening reads',
        ])->assertOk()
            ->assertJsonPath('name', 'Evening reads');

        $this->deleteJson("/api/collections/{$collectionId}/books/{$book->id}")->assertNoContent();
        $this->assertDatabaseHas('books', ['id' => $book->id]);
        $this->assertDatabaseMissing('collection_books', [
            'collection_id' => $collectionId,
            'book_id' => $book->id,
        ]);

        $this->deleteJson("/api/collections/{$collectionId}")->assertNoContent();
        $this->assertDatabaseMissing('collections', ['id' => $collectionId]);
        $this->assertDatabaseHas('books', ['id' => $book->id]);
    }

    public function test_collection_management_requires_authentication_and_valid_books(): void
    {
        $this->postJson('/api/collections', ['name' => 'Private'])->assertUnauthorized();

        $this->actingAsLibraryOwner();
        $collection = Collection::create(['name' => 'Private']);

        $this->postJson("/api/collections/{$collection->id}/books", ['book_id' => 999])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['book_id']);
    }
}
