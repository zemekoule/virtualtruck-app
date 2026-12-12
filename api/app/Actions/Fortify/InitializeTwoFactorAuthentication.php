<?php

declare(strict_types=1);

namespace App\Actions\Fortify;

use App\Models\User;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;

class InitializeTwoFactorAuthentication extends EnableTwoFactorAuthentication
{
    /** @param User $user */
    public function __invoke($user, $force = false): void
    {
        $user->getConnection()->transaction(function () use ($user): void {
            $currentUser = $user->newQuery()->whereKey($user->getKey())->lockForUpdate()->firstOrFail();

            // Older tabs can still send force. Keep the existing setup in that case, too.
            parent::__invoke($currentUser);
        });

        $user->refresh();
    }
}
