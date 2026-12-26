<?php

namespace App\Console\Commands;

use App\Models\Event;
use App\Models\MembershipStatus;
use App\Models\Tenant;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;

class BackfillHistoricalAttendanceInvitations extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'attendance:backfill-invitations';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Backfill and lock historical event attendance invitations';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        Tenant::query()->chunkById(100, function ($tenants): void {
            $tenants->each(function (Tenant $tenant): void {
                tenancy()->initialize($tenant);

                try {
                    $historyTrackedFrom = tz_from_tenant_to_utc(MembershipStatus::HISTORY_TRACKED_FROM);

                    Event::query()
                        ->whereNull('invitations_locked_at')
                        ->where(function (Builder $query) use ($historyTrackedFrom): void {
                            $query
                                ->where('end_date', '<', now())
                                ->orWhere('start_date', '<', $historyTrackedFrom);
                        })
                        ->chunkById(100, fn ($events) => $events->each(
                            fn (Event $event) => $event->reconcileAttendanceInvitations(historical: true),
                        ));
                } finally {
                    tenancy()->end();
                }
            });
        });

        return self::SUCCESS;
    }
}
