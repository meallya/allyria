<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAllyriaOwner
{
    public const OWNER_SESSION_KEY = 'allyria.owner_authenticated_user_id';

    public function handle(Request $request, Closure $next): Response
    {
        $ownerId = User::query()->oldest('id')->value('id');
        $user = $request->user();

        abort_unless($user && (string) $user->getKey() === (string) $ownerId,
            403,
            'Only the Allyria owner can access this library.',
        );

        $webGuard = Auth::guard('web');
        $sessionOwnerId = $request->hasSession()
            ? $request->session()->get(self::OWNER_SESSION_KEY)
            : null;
        $webUser = $webGuard->user();

        abort_unless(
            $request->hasSession()
                && $webUser
                && (string) $webUser->getKey() === (string) $ownerId
                && (
                    (string) $sessionOwnerId === (string) $ownerId
                    || $webGuard->viaRemember()
                ),
            401,
            'An authenticated owner session is required.',
        );

        return $next($request);
    }
}
