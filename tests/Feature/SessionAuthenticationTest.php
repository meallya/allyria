<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAllyriaOwner;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SessionAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_log_in_with_email_password_and_remember_session(): void
    {
        $owner = User::factory()->create([
            'email' => 'allya@example.test',
            'password' => Hash::make('little-library'),
        ]);

        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/login', [
                'email' => 'ALLYA@example.test',
                'password' => 'little-library',
                'remember' => true,
            ])
            ->assertOk()
            ->assertJsonPath('user.id', $owner->id)
            ->assertSessionHas(EnsureAllyriaOwner::OWNER_SESSION_KEY, (string) $owner->id);

        $this->assertNotEmpty($owner->fresh()->remember_token);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('id', $owner->id);
    }

    public function test_login_rejects_invalid_credentials_and_non_owner_accounts(): void
    {
        $owner = User::factory()->create([
            'email' => 'owner@example.test',
            'password' => Hash::make('owner-password'),
        ]);
        $otherUser = User::factory()->create([
            'email' => 'other@example.test',
            'password' => Hash::make('other-password'),
        ]);

        $headers = ['Origin' => 'http://localhost:5173'];
        $this->postJson('/api/login', [
            'email' => $owner->email,
            'password' => 'wrong-password',
        ], $headers)->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->postJson('/api/login', [
            'email' => $otherUser->email,
            'password' => 'other-password',
        ], $headers)->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_personal_access_token_alone_cannot_open_the_private_api(): void
    {
        $owner = User::factory()->create();
        Sanctum::actingAs($owner);

        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson('/api/books')->assertUnauthorized();
    }

    public function test_owner_can_log_out_and_invalidate_the_session(): void
    {
        $owner = User::factory()->create([
            'email' => 'allya@example.test',
            'password' => Hash::make('little-library'),
        ]);
        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/login', [
                'email' => $owner->email,
                'password' => 'little-library',
            ])
            ->assertOk();

        $this->postJson('/logout')->assertNoContent();
        $this->getJson('/api/user')->assertUnauthorized();
    }
}
