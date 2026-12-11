<?php

namespace App\Console\Commands;

use App\Mail\AttendanceReport;
use App\Models\Attendance;
use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\Membership;
use App\Models\Tenant;
use App\Models\User;
use App\Models\VoicePart;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Mail;
use Stancl\Tenancy\Database\Models\Domain;

class SendTestAttendanceReport extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'attendance:send-test-report {event?} {email?}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Send a test attendance report for an event, or a sample report when no event is given';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $eventId = $this->argument('event');
        $email = $this->argument('email');

        if ($email === null && filter_var($eventId, FILTER_VALIDATE_EMAIL)) {
            $email = $eventId;
            $eventId = null;
        }

        if ($email === null) {
            $this->error('Provide an email address, optionally preceded by an event ID.');

            return self::FAILURE;
        }

        $previewMemberships = null;

        if ($eventId === null) {
            tenancy()->end();
            $event = $this->makePreviewEvent();
            $previewMemberships = $this->makePreviewMemberships($event);
        } else {
            $event = Event::find($eventId);

            if (! $event) {
                $this->error("Event with ID {$eventId} not found.");

                return self::FAILURE;
            }

            tenancy()->initialize($event->tenant_id);
        }

        Mail::to($email)->send(new AttendanceReport($event, previewMemberships: $previewMemberships));

        if ($eventId !== null) {
            tenancy()->end();
            $this->info("Attendance report for event '{$event->title}' sent to {$email}.");

            return self::SUCCESS;
        }

        $this->info("Attendance report preview sent to {$email}.");

        return self::SUCCESS;
    }

    private function makePreviewEvent(): Event
    {
        $tenant = new Tenant();
        $tenant->setRawAttributes([
            'id' => 'attendance-report-preview',
            'name' => 'Sample Choir',
            'timezone' => 'UTC',
        ], true);

        $domain = new Domain();
        $domain->setRawAttributes([
            'domain' => 'preview',
            'is_primary' => true,
        ], true);
        $tenant->setRelation('domains', collect([$domain]));

        $ensembles = collect([
            ['id' => 1, 'name' => 'Harmony Choir'],
            ['id' => 2, 'name' => 'Chamber Voices'],
        ])->map(function (array $ensembleData) use ($tenant): Ensemble {
            $ensemble = new Ensemble();
            $ensemble->setRawAttributes([
                ...$ensembleData,
                'tenant_id' => $tenant->id,
            ], true);

            return $ensemble;
        });

        $event = new Event();
        $event->setRawAttributes([
            'id' => 'preview',
            'tenant_id' => $tenant->id,
            'title' => 'Attendance Report Preview',
            'start_date' => now()->utc()->toDateTimeString(),
        ], true);
        $event->setRelation('tenant', $tenant);
        $event->setRelation('ensembles', $ensembles);

        return $event;
    }

    /**
     * @return Collection<int, Membership>
     */
    private function makePreviewMemberships(Event $event): Collection
    {
        $singers = collect([
            ['first_name' => 'Lena', 'last_name' => 'Park', 'response' => 'present', 'reason' => null, 'ensemble_id' => 1, 'voice_part_id' => 1, 'voice_part' => 'Soprano'],
            ['first_name' => 'Drew', 'last_name' => 'Patel', 'response' => 'late', 'reason' => 'Traffic delay', 'ensemble_id' => 1, 'voice_part_id' => 2, 'voice_part' => 'Alto'],
            ['first_name' => 'Alex', 'last_name' => 'Morgan', 'response' => 'absent', 'reason' => 'Sick', 'ensemble_id' => 1, 'voice_part_id' => 2, 'voice_part' => 'Alto'],
            ['first_name' => 'Jamie', 'last_name' => 'Chen', 'response' => 'absent', 'reason' => null, 'ensemble_id' => 1, 'voice_part_id' => 1, 'voice_part' => 'Soprano'],
            ['first_name' => 'Casey', 'last_name' => 'Rivera', 'response' => 'late_deemed_absent', 'reason' => 'Train delay', 'ensemble_id' => 2, 'voice_part_id' => 3, 'voice_part' => 'Bass'],
            ['first_name' => 'Taylor', 'last_name' => 'Quinn', 'response' => 'late_deemed_absent', 'reason' => null, 'ensemble_id' => 2, 'voice_part_id' => 4, 'voice_part' => 'Tenor'],
        ]);

        return $singers->map(function (array $singer, int $index) use ($event): Membership {
            $membership = new Membership();
            $membership->setRawAttributes([
                'id' => $index + 1,
                'tenant_id' => $event->tenant_id,
            ], true);

            $user = new User();
            $user->setRawAttributes([
                'id' => $index + 1,
                'first_name' => $singer['first_name'],
                'last_name' => $singer['last_name'],
                'email' => "preview-{$index}@example.com",
            ], true);

            $ensemble = $event->ensembles->firstWhere('id', $singer['ensemble_id']);
            $voicePart = new VoicePart();
            $voicePart->setRawAttributes([
                'id' => $singer['voice_part_id'],
                'title' => $singer['voice_part'],
            ], true);

            $enrolment = new Enrolment();
            $enrolment->setRawAttributes([
                'membership_id' => $membership->id,
                'ensemble_id' => $ensemble->id,
                'voice_part_id' => $voicePart->id,
            ], true);
            $enrolment->setRelation('ensemble', $ensemble);
            $enrolment->setRelation('voice_part', $voicePart);

            $attendance = new Attendance();
            $attendance->setRawAttributes([
                'event_id' => $event->id,
                'membership_id' => $membership->id,
                'response' => $singer['response'],
                'absent_reason' => $singer['reason'],
                'source' => 'preview',
            ], true);

            $membership->setRelation('user', $user);
            $membership->setRelation('enrolments', collect([$enrolment]));
            $membership->setRelation('attendances', collect([$attendance]));

            return $membership;
        });
    }
}
