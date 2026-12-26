<?php

namespace App\Jobs;

use App\Models\Event;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Foundation\Queue\Queueable;

class LockStartedEventInvitations implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        Event::query()
            ->with('tenant')
            ->whereNull('invitations_locked_at')
            ->where('start_date', '<=', now())
            ->get()
            ->groupBy('tenant_id')
            ->each(function (Collection $events, string $tenantId): void {
                tenancy()->initialize($tenantId);
                $events->each(fn (Event $event) => $event->reconcileAttendanceInvitations());
                tenancy()->end();
            });
    }
}
