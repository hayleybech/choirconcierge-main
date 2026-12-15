<?php

namespace App\Http\Controllers;

use App\Features\InboxFeature;
use App\Http\Requests\UpdateInboxPreferenceRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;

class InboxPreferenceController extends Controller
{
    public function update(UpdateInboxPreferenceRequest $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isSuperAdmin, 403);

        InboxFeature::setPersonalOverride($user, $request->validated('enabled') ? true : null);

        $redirect = $request->routeIs('central.account.labs.inbox-preview.update')
            ? redirect()->route('central.account.edit', ['tab' => 'labs'])
            : redirect()->route('account.edit', ['tab' => 'labs']);

        return $redirect->with('status', 'Inbox preview preference updated.');
    }
}
