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
}
