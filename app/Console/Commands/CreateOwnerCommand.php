<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class CreateOwnerCommand extends Command
{
    protected $signature = 'allyria:owner';

    protected $description = 'Interactively create the first Allyria owner account';

    public function handle(): int
    {
        if (User::query()->exists()) {
            $this->error('An owner account already exists; no account was created.');

            return self::FAILURE;
        }

        $name = trim((string) $this->ask('Owner name'));
        $email = strtolower(trim((string) $this->ask('Owner email')));
        $password = (string) $this->secret('Owner password (minimum 4 characters)');
        $confirmation = (string) $this->secret('Confirm owner password');

        $identity = Validator::make(
            [
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'password_confirmation' => $confirmation,
            ],
            [
                'name' => ['required', 'string', 'max:255'],
                'email' => ['required', 'email', 'max:255', 'unique:users,email'],
                'password' => ['required', 'string', 'min:4', 'confirmed'],
            ],
        );

        if ($identity->fails()) {
            foreach ($identity->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $created = DB::transaction(function () use ($name, $email, $password): bool {
            if (User::query()->lockForUpdate()->first()) {
                return false;
            }

            User::create([
                'name' => $name,
                'email' => $email,
                'password' => Hash::make($password),
            ]);

            return true;
        });

        if (! $created) {
            $this->error('An owner account already exists; no account was created.');

            return self::FAILURE;
        }

        $this->info('Allyria owner account created.');

        return self::SUCCESS;
    }
}
