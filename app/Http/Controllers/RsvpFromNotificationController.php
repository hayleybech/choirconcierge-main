<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Http\Request;

class RsvpFromNotificationController extends Controller
{
    public function __invoke(Request $request, Event $event, User $user)
    {
        $request->validate([
            'response' => ['required', 'in:yes,maybe,no'],
        ]);

        $membership = $user->memberships()->where('tenant_id', $event->tenant_id)->firstOrFail();
        abort_unless(Membership::eligibleForEvent($event)->whereKey($membership->id)->exists(), 404);

        $event->rsvps()->updateOrCreate(
            ['membership_id' => $membership->id],
            ['response' => $request->input('response')]
        );

        return redirect()
            ->route(auth()->user() ? 'dash' : 'login')
            ->with(['status' => 'RSVP saved.']);
    }
}
