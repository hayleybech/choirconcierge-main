<?php

use App\Enums\SingerStatus;
use App\Models\Attendance;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\Membership;
use Illuminate\Console\Command;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

it('locks every pre-history event even when its end date is not in the past', function (): void {
    $event = Event::factory()->create([
        'start_date' => '2026-04-23 10:00:00',
        'end_date' => '2027-01-01 12:00:00',
        'invitations_locked_at' => null,
    ]);

    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);
    expect($event->fresh()->invitations_locked_at?->format('Y-m-d H:i:s'))
        ->toBe($event->end_date?->format('Y-m-d H:i:s'));
});

it('locks pre-history events from existing attendance evidence without synthesizing invitations', function (): void {
    $eventStart = now()->subMonths(9);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($eventStart)->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant($eventStart->copy()->addHours(2))->toDateTimeString(),
        'invitations_locked_at' => null,
    ]);
    $recordedMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::ARCHIVED_MEMBERS, $eventStart->copy()->subMonth()->toDateTimeString()],
    ]);
    $unknownMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $eventStart->copy()->subMonth()->toDateTimeString()],
    ]);
    $untrackedMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $eventStart->copy()->subMonth()->toDateTimeString()],
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => $recordedMembership->id,
        'response' => 'present',
        'source' => 'manual',
        'created_at' => $eventStart->copy()->addMinutes(10),
        'updated_at' => $eventStart->copy()->addMinutes(10),
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => $unknownMembership->id,
        'response' => 'unknown',
        'source' => null,
    ]);

    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);

    $event = $event->fresh();
    expect($event->invitations_locked_at?->format('Y-m-d H:i:s'))
        ->toBe($event->end_date?->format('Y-m-d H:i:s'));
    expect(Attendance::query()->where('event_id', $event->id)->pluck('membership_id')->sort()->values()->all())
        ->toBe([$recordedMembership->id, $unknownMembership->id]);
    expect($event->considered_memberships()->pluck('memberships.id')->sort()->values()->all())
        ->toBe([$recordedMembership->id, $unknownMembership->id]);
    expect(Attendance::query()->where('event_id', $event->id)->where('membership_id', $recordedMembership->id)->first())
        ->created_at->format('Y-m-d H:i:s')->toBe($eventStart->copy()->addMinutes(10)->format('Y-m-d H:i:s'));
    expect(Attendance::query()->where('event_id', $event->id)->where('membership_id', $untrackedMembership->id)->exists())
        ->toBeFalse();
});

it('backfills status-history-era invitations with an idempotent historical source', function (): void {
    $this->travelTo('2026-12-26 12:00:00');

    $eventStart = now()->subMonths(6);
    $backfillTimestamp = now();
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($eventStart)->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant($eventStart->copy()->addHours(2))->toDateTimeString(),
        'invitations_locked_at' => null,
    ]);
    $eligibleMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $eventStart->copy()->subDay()->toDateTimeString()],
    ]);
    $existingMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $eventStart->copy()->subDay()->toDateTimeString()],
    ]);
    $existingCreatedAt = $eventStart->copy()->addMinutes(20);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => $existingMembership->id,
        'response' => 'present',
        'source' => 'manual',
        'created_at' => $existingCreatedAt,
        'updated_at' => $existingCreatedAt,
    ]);

    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);
    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);

    $historicalAttendance = Attendance::query()
        ->where('event_id', $event->id)
        ->where('membership_id', $eligibleMembership->id)
        ->firstOrFail();

    expect($historicalAttendance->response)->toBe('unknown')
        ->and($historicalAttendance->source)->toBe('historical-backfill')
        ->and($historicalAttendance->created_at->format('Y-m-d H:i:s'))
        ->toBe($backfillTimestamp->format('Y-m-d H:i:s'))
        ->and($historicalAttendance->updated_at->format('Y-m-d H:i:s'))
        ->toBe($backfillTimestamp->format('Y-m-d H:i:s'))
        ->and(Attendance::query()->where('event_id', $event->id)->count())->toBe(2);

    expect(Attendance::query()->where('event_id', $event->id)->where('membership_id', $existingMembership->id)->first())
        ->response->toBe('present')
        ->source->toBe('manual')
        ->created_at->format('Y-m-d H:i:s')->toBe($existingCreatedAt->format('Y-m-d H:i:s'));
});

it('can rerun a partially failed backfill without duplicating invitations', function (): void {
    $eventStart = now()->subMonths(6);
    $firstEvent = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($eventStart)->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant($eventStart->copy()->addHours(2))->toDateTimeString(),
        'invitations_locked_at' => null,
    ]);
    $secondEvent = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($eventStart->copy()->addDay())->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant($eventStart->copy()->addDay()->addHours(2))->toDateTimeString(),
        'invitations_locked_at' => null,
    ]);
    $membership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $eventStart->copy()->subDay()->toDateTimeString()],
    ]);
    $shouldFail = true;

    DB::listen(function (QueryExecuted $query) use (&$shouldFail, $secondEvent): void {
        if ($shouldFail
            && str_contains(strtolower($query->sql), 'update')
            && str_contains(strtolower($query->sql), 'events')
            && in_array((string) $secondEvent->id, array_map('strval', $query->bindings), true)) {
            throw new RuntimeException('Simulated backfill failure.');
        }
    });

    expect(fn (): int => Artisan::call('attendance:backfill-invitations'))
        ->toThrow(RuntimeException::class, 'Simulated backfill failure.');
    expect($firstEvent->fresh()->invitations_locked_at)->not->toBeNull();
    expect($secondEvent->fresh()->invitations_locked_at)->toBeNull();
    expect(Attendance::query()->where('event_id', $firstEvent->id)->where('membership_id', $membership->id)->count())
        ->toBe(1);
    expect(Attendance::query()->where('event_id', $secondEvent->id)->where('membership_id', $membership->id)->count())
        ->toBe(0);

    $shouldFail = false;
    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);
    expect($secondEvent->fresh()->invitations_locked_at)->not->toBeNull();
    expect(Attendance::query()->where('event_id', $firstEvent->id)->where('membership_id', $membership->id)->count())
        ->toBe(1);
    expect(Attendance::query()->where('event_id', $secondEvent->id)->where('membership_id', $membership->id)->count())
        ->toBe(1);
});

it('normalizes historical invitations for every tenant', function (): void {
    $tenant1 = tenant();
    $event1 = Event::factory()->create([
        'start_date' => '2026-03-01 10:00:00',
        'end_date' => '2026-03-01 12:00:00',
        'invitations_locked_at' => null,
    ]);
    $member1 = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
    Attendance::factory()->create(['event_id' => $event1->id, 'membership_id' => $member1->id, 'response' => 'present']);
    tenancy()->end();

    $tenant2 = \App\Models\Tenant::factory()->create();
    tenancy()->initialize($tenant2);
    $event2 = Event::factory()->create([
        'start_date' => '2026-03-01 10:00:00',
        'end_date' => '2026-03-01 12:00:00',
        'invitations_locked_at' => null,
    ]);
    $member2 = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
    Attendance::factory()->create(['event_id' => $event2->id, 'membership_id' => $member2->id, 'response' => 'absent']);
    tenancy()->end();

    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);

    tenancy()->initialize($tenant1);
    expect(Event::findOrFail($event1->id)->invitations_locked_at)->not->toBeNull();
    tenancy()->initialize($tenant2);
    expect(Event::findOrFail($event2->id)->invitations_locked_at)->not->toBeNull();
});

it('keeps query and loaded locked invitation reads aligned after membership changes', function (): void {
    $currentTenant = tenant();
    $event = Event::factory()->create([
        'start_date' => '2026-03-01 10:00:00',
        'end_date' => '2026-03-01 12:00:00',
        'invitations_locked_at' => null,
    ]);
    $membership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, '2025-01-01'],
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => $membership->id,
        'response' => 'present',
    ]);

    expect(Artisan::call('attendance:backfill-invitations'))->toBe(Command::SUCCESS);
    tenancy()->initialize($currentTenant);

    $membership->statuses()->create([
        'status' => SingerStatus::ARCHIVED_MEMBERS,
        'created_at' => '2026-04-01 00:00:00',
        'updated_at' => '2026-04-01 00:00:00',
    ]);
    $event->ensembles()->attach(Ensemble::factory()->create());

    expect($event->fresh()->considered_memberships()->pluck('memberships.id')->all())
        ->toBe([$membership->id]);
    expect(Membership::with('attendances')->findOrFail($membership->id)->isConsideredForEvent($event->fresh()))
        ->toBeTrue();
});
