<?php

namespace App\Features;

use App\Models\User;
use Laravel\Pennant\Feature;

class PitchChargeFeature
{
    public const string FEATURE = 'pitch-charge';

    public static function define(): void
    {
        Feature::define(self::FEATURE, fn (User $user): bool => false);
    }

    public static function enabled(?User $user = null): bool
    {
        return $user !== null && Feature::for($user)->active(self::FEATURE);
    }

    public static function availableTo(User $user): bool
    {
        return true;
    }

    public static function setEnabled(User $user, bool $enabled): void
    {
        Feature::for($user)->activate(self::FEATURE, $enabled);
    }
}
