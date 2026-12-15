<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SanctumAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_api_rejects_guests(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson('/api/books')->assertUnauthorized();
    }

    public function test_spa_cors_preflight_allows_configured_origin_with_credentials(): void
    {
        $this->options('/api/user', [], [
            'Origin' => 'http://localhost:5173',
            'Access-Control-Request-Method' => 'GET',
            'Access-Control-Request-Headers' => 'content-type,x-xsrf-token',
        ])->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');
    }

    public function test_passkey_and_public_registration_endpoints_are_not_available(): void
    {
        $this->getJson('/api/passkeys/status')->assertNotFound();
        $this->getJson('/api/passkeys/authentication/options')->assertNotFound();
        $this->getJson('/api/passkeys/registration/options')->assertNotFound();
        $this->postJson('/api/passkeys/authentication/verify')->assertNotFound();
        $this->postJson('/api/passkeys/registration/verify')->assertNotFound();
        $this->getJson('/passkeys/login/options')->assertNotFound();
        $this->getJson('/user/passkeys/options')->assertNotFound();
    }

    public function test_public_registration_endpoint_is_not_available(): void
    {
        $this->postJson('/register')->assertNotFound();
    }

    public function test_only_the_first_owner_account_can_access_the_private_api(): void
    {
        User::factory()->create([
            'email' => 'owner@example.test',
        ]);
        $otherUser = User::factory()->create([
            'email' => 'other@example.test',
        ]);

        $this->actingAsLibraryOwner($otherUser);
        $this->getJson('/api/user')->assertForbidden();
    }

    public function test_a_legacy_passkey_session_is_not_authorized(): void
    {
        $owner = User::factory()->create();

        $this->withHeader('Origin', 'http://localhost:5173')
            ->actingAs($owner, 'web')
            ->withSession(['allyria.passkey_verified_user_id' => (string) $owner->id])
            ->getJson('/api/user')
            ->assertUnauthorized();
    }
}
