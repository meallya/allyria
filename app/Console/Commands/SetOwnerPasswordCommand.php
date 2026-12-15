<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class SetOwnerPasswordCommand extends Command
{
    protected $signature = 'allyria:owner:password';

    protected $description = 'Set or reset the Allyria owner password locally';

    public function handle(): int
    {
        $owner = User::query()->oldest('id')->first();

        if (! $owner) {
            $this->error('Create the owner account first with php artisan allyria:owner.');

            return self::FAILURE;
        }

        $password = (string) $this->secret('Owner password (minimum 4 characters)');
        $confirmation = (string) $this->secret('Confirm owner password');
        $validator = Validator::make(
            ['password' => $password, 'password_confirmation' => $confirmation],
            ['password' => ['required', 'string', 'min:4', 'confirmed']],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $owner->forceFill(['password' => Hash::make($password)])->save();
        $this->info('Allyria owner password updated.');

        return self::SUCCESS;
    }
}
