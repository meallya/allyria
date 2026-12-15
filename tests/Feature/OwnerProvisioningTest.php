<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OwnerProvisioningTest extends TestCase
{
    use RefreshDatabase;

    public function test_interactive_command_creates_one_owner_with_a_password(): void
    {
        $this->artisan('allyria:owner')
            ->expectsQuestion('Owner name', 'Allya')
            ->expectsQuestion('Owner email', 'allya@example.test')
            ->expectsQuestion('Owner password (minimum 4 characters)', 'book')
            ->expectsQuestion('Confirm owner password', 'book')
            ->expectsOutputToContain('Allyria owner account created.')
            ->assertExitCode(0);

        $this->assertDatabaseCount('users', 1);
        $owner = User::firstOrFail();
        $this->assertSame('Allya', $owner->name);
        $this->assertSame('allya@example.test', $owner->email);
        $this->assertFalse(Hash::needsRehash($owner->password));
        $this->assertTrue(Hash::check('book', $owner->password));
    }

    public function test_owner_password_can_be_reset_locally_with_confirmation(): void
    {
        $owner = User::factory()->create();

        $this->artisan('allyria:owner:password')
            ->expectsQuestion('Owner password (minimum 4 characters)', 'new-password')
            ->expectsQuestion('Confirm owner password', 'new-password')
            ->expectsOutputToContain('Allyria owner password updated.')
            ->assertExitCode(0);

        $this->assertTrue(Hash::check('new-password', $owner->fresh()->password));
    }

    public function test_owner_command_refuses_to_create_a_second_account(): void
    {
        User::factory()->create();

        $this->artisan('allyria:owner')
            ->expectsOutputToContain('An owner account already exists; no account was created.')
            ->assertExitCode(1);

        $this->assertDatabaseCount('users', 1);
    }

}
