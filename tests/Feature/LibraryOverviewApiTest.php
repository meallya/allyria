<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LibraryOverviewApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_read_library_sections_and_manage_reading_goals(): void
    {
        $this->actingAsLibraryOwner();

        foreach ([
            '/api/collections',
            '/api/reading-history',
            '/api/bookmarks',
            '/api/notes',
            '/api/settings',
            '/api/categories',
        ] as $endpoint) {
            $this->getJson($endpoint)->assertOk();
        }

        $created = $this->postJson('/api/reading-goals', [
            'title' => 'Finish a few books',
            'target_books' => 3,
        ])->assertCreated()
            ->assertJsonPath('data.title', 'Finish a few books')
            ->assertJsonPath('data.progress.target', 3);

        $goalId = $created->json('data.id');

        $this->getJson('/api/reading-goals')
            ->assertOk()
            ->assertJsonPath('data.0.id', $goalId);

        $this->deleteJson("/api/reading-goals/{$goalId}")->assertNoContent();
        $this->assertDatabaseMissing('reading_goals', ['id' => $goalId]);
    }
}
