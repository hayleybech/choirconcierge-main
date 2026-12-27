<?php

use App\Enums\SingerStatus;
use App\Jobs\LockStartedEventInvitations;
use App\Models\Attendance;
use App\Models\Event;
use Illuminate\Support\Facades\DB;

it('locks started event invitations before attendance is opened', function () {
    $startDate = now()->subHour();
    $eligibleMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $startDate->copy()->subHour()->toDateTimeString()],
    ]);
    $lateMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::PROSPECTS, $startDate->copy()->subHour()->toDateTimeString()],
        [SingerStatus::MEMBERS, $startDate->copy()->addMinute()->toDateTimeString()],
    ]);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($startDate)->toDateTimeString(),
        'invitations_locked_at' => null,
    ]);

    tenancy()->end();
    (new LockStartedEventInvitations())->handle();

    expect(DB::table('events')->where('id', $event->id)->value('invitations_locked_at'))->not->toBeNull();
    expect(Attendance::query()->where('event_id', $event->id)->where('membership_id', $eligibleMembership->id)->exists())->toBeTrue();
    expect(Attendance::query()->where('event_id', $event->id)->where('membership_id', $lateMembership->id)->exists())->toBeFalse();
});

it('can be rerun without duplicating invitations', function () {
    $member = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, now()->subDay()->toDateTimeString()],
    ]);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant(now()->subHour())->toDateTimeString(),
    ]);

    tenancy()->end();
    $job = new LockStartedEventInvitations();
    $job->handle();
    $job->handle();

    expect(Attendance::query()
        ->where('event_id', $event->id)
        ->where('membership_id', $member->id)
        ->count())->toBe(1);
});

it('locks each started occurrence of a recurring event independently', function () {
    $member = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, now()->subWeek()->toDateTimeString()],
    ]);
    $event = Event::factory()->create([
        'call_time' => tz_from_utc_to_tenant(now()->subDays(3))->toDateTimeString(),
        'start_date' => tz_from_utc_to_tenant(now()->subDays(3)->addHour())->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant(now()->subDays(3)->addHours(3))->toDateTimeString(),
        'is_repeating' => true,
        'repeat_frequency_amount' => 1,
        'repeat_frequency_unit' => 'days',
        'repeat_until' => tz_from_utc_to_tenant(now()->subDay())->toDateTimeString(),
    ]);

    $occurrences = Event::query()->where('repeat_parent_id', $event->id)->get();

    tenancy()->end();
    (new LockStartedEventInvitations())->handle();

    expect($occurrences->every(fn (Event $occurrence): bool => $occurrence->fresh()->invitations_locked_at !== null))->toBeTrue();
    expect(Attendance::query()
        ->whereIn('event_id', $occurrences->pluck('id'))
        ->where('membership_id', $member->id)
        ->count())->toBe($occurrences->count());
});
