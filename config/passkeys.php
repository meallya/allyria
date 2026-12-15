<?php

$appUrl = env('APP_URL', 'http://localhost');
$rpId = env('PASSKEYS_RP_ID', parse_url($appUrl, PHP_URL_HOST));
$defaultOrigins = array_filter(array_map(
    static fn (string $domain): string => (parse_url($appUrl, PHP_URL_SCHEME) ?: 'http').'://'.$domain,
    explode(',', env('SANCTUM_STATEFUL_DOMAINS', 'localhost')),
));
$allowedOrigins = env('PASSKEYS_ALLOWED_ORIGINS');

return [
    'relying_party_id' => $rpId,
    'allowed_origins' => $allowedOrigins
        ? array_values(array_filter(array_map('trim', explode(',', $allowedOrigins))))
        : array_values(array_unique([$appUrl, ...$defaultOrigins])),
    'user_handle_secret' => env('PASSKEYS_USER_HANDLE_SECRET', env('APP_KEY')),
    'timeout' => 60000,
    'guard' => 'web',
    'middleware' => ['web'],
    'management_middleware' => [],
    'throttle' => 'throttle:10,1',
    'redirect' => '/',
];
