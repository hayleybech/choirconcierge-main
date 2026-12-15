<?php

namespace App\Http\Controllers\Central;

use App\Features\InboxFeature;
use App\Features\Labs;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProfileRequest;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AccountController extends Controller
{
    public function edit(): View|Response
    {
        $user = auth()->user();

        return Inertia::render('Central/Account/Edit', [
            'two_factor_enabled' => $user->hasTwoFactorEnabled(),
            'recovery_codes' => $user->hasTwoFactorEnabled() ? $user->getRecoveryCodes() : [],
            'email_preferences' => $user->emailPreferences(),
            'can_receive_attendance_reports' => $user->canReceiveAttendanceReports(),
            'inbox_preference' => $user->isSuperAdmin ? InboxFeature::personalOverride($user) : null,
            'labs' => Labs::activeFor($user),
            'has_active_labs' => Labs::hasAccessToAnyActiveLab($user),
        ]);
    }

    public function update(ProfileRequest $request): RedirectResponse
    {
        auth()->user()->update($request->validated());

        return redirect()
            ->route('central.account.edit', ['tab' => $request->validated('tab')])
            ->with(['status' => 'Account Settings updated.']);
    }
}
