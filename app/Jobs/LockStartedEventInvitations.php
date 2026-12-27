<?php

namespace App\Jobs;

use App\Models\Event;
use App\Models\Tenant;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class LockStartedEventInvitations implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        Tenant::query()->chunkById(100, function ($tenants): void {
            $tenants->each(function (Tenant $tenant): void {
                tenancy()->initialize($tenant);

                try {
                    Event::query()
                        ->whereNull('invitations_locked_at')
                        ->where('start_date', '<=', now())
                        ->chunkById(100, fn ($events) => $events->each(
                            fn (Event $event) => $event->reconcileAttendanceInvitations(),
                        ));
                } finally {
                    tenancy()->end();
                }
            });
        });
    }
}
