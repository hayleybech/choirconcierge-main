<?php

namespace App\Jobs;

use App\Enums\EmailCategory;
use App\Mail\AttendanceReport;
use App\Models\Event;
use App\Models\Membership;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class SendAttendanceReports implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * Create a new job instance.
     */
    public function __construct()
    {
        //
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        Event::query()
            ->with('tenant')
            ->whereBetween('end_date', [now()->subHour()->subMinutes(30), now()])
            ->whereNotNull('invitations_locked_at')
            ->whereNull('attendance_report_sent_at')
            ->whereHas('attendances', function (Builder $query) {
                $query->whereIn('source', ['qr-code', 'kiosk']);
            })
            ->get()
            ->groupBy('tenant_id')
            ->each(function (Collection $events, string $tenantId): void {
                tenancy()->initialize($tenantId);

                try {
                    $events->each(function (Event $event): void {
                        $this->sendAttendanceReport($event);
                    });
                } finally {
                    tenancy()->end();
                }
            });
    }

    protected function sendAttendanceReport(Event $event): void
    {
        DB::transaction(function () use ($event): void {
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);

            if ($event->attendance_report_sent_at !== null) {
                return;
            }

            Membership::with('user')->whereHas('roles', function ($query) {
                $query->whereJsonContains('abilities', 'attendances_view');
            })->get()->each(function ($member) use ($event) {
                if (! $member->user?->hasEmailPreference(EmailCategory::ATTENDANCE_REPORTS)) {
                    return;
                }

                Mail::to($member->user->email)->send(new AttendanceReport($event, $member->user));
            });

            $event->forceFill(['attendance_report_sent_at' => now()])->saveQuietly();
        });
    }
}
