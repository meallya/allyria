<?php

namespace Tests;

use App\Http\Middleware\EnsureAllyriaOwner;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function actingAsLibraryOwner(?User $user = null): User
    {
        $user ??= User::factory()->create();
        $this->actingAs($user, 'web');
        $this->withHeader('Origin', 'http://localhost:5173');
        $this->withSession([
            EnsureAllyriaOwner::OWNER_SESSION_KEY => (string) $user->getKey(),
        ]);

        return $user;
    }
}
