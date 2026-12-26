<?php

namespace App\Console\Commands;

use App\Models\Event;
use App\Models\Tenant;
use Illuminate\Console\Command;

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
                    Event::query()
                        ->whereNull('invitations_locked_at')
                        ->where('end_date', '<', now())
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
