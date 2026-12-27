<?php

namespace App\Features;

use App\Models\User;
use Illuminate\Support\Collection;

class Labs
{
    /**
     * @return Collection<int, array{key: string, name: string, description: string, enabled: bool}>
     */
    public static function activeFor(User $user): Collection
    {
        return collect([
            PitchChargeFeature::availableTo($user)
                ? [
                    'key' => PitchChargeFeature::FEATURE,
                    'name' => 'Pitch pipe charge',
                    'description' => 'Hold a pitch button for one second to charge; the note plays once the charge is full.',
                    'enabled' => PitchChargeFeature::enabled($user),
                ]
                : null,
            $user->isSuperAdmin
                ? [
                    'key' => 'inbox-preview',
                    'name' => 'Inbox Preview',
                    'description' => 'When on, force Inbox Preview on for your account across all tenants. When off, each tenant’s setting applies.',
                    'enabled' => InboxFeature::personalOverride($user) === true,
                ]
                : null,
        ])->filter()->values();
    }

    public static function hasAccessToAnyActiveLab(User $user): bool
    {
        return self::activeFor($user)->isNotEmpty();
    }
}
