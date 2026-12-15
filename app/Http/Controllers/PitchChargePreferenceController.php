<?php

namespace App\Http\Controllers;

use App\Features\PitchChargeFeature;
use App\Http\Requests\UpdatePitchChargePreferenceRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;

class PitchChargePreferenceController extends Controller
{
    public function update(UpdatePitchChargePreferenceRequest $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        PitchChargeFeature::setEnabled($user, (bool) $request->validated('enabled'));

        $redirect = $request->routeIs('central.account.labs.pitch-charge.update')
            ? redirect()->route('central.account.edit', ['tab' => 'labs'])
            : redirect()->route('account.edit', ['tab' => 'labs']);

        return $redirect->with('status', 'Labs settings updated.');
    }
}
