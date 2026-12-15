<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureAllyriaOwner;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class SessionController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $owner = User::query()->oldest('id')->first();
        $emailMatches = $owner && strcasecmp($owner->email, trim($data['email'])) === 0;

        if (! $emailMatches || ! Hash::check($data['password'], $owner->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        Auth::guard('web')->login($owner, $data['remember'] ?? false);
        $request->session()->regenerate();
        $request->session()->put(EnsureAllyriaOwner::OWNER_SESSION_KEY, (string) $owner->getKey());

        return response()->json(['user' => $owner]);
    }
}
