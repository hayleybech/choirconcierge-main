<?php

namespace Tests\Feature\Http\Controllers;

use App\Enums\SingerStatus;
use App\Models\Attendance;
use App\Models\Enrolment;
use App\Models\Event;
use App\Models\EventType;
use App\Models\Membership;
use App\Models\VoicePart;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * @see \App\Http\Controllers\AttendanceReportController
 */
class AttendanceReportControllerTest extends TestCase
{
    public function test_it_only_considers_singers_with_tracked_attendance_or_active_membership_for_each_event(): void
    {
        $this->actingAsRole('Admin');

        $typeId = EventType::where('title', 'Rehearsal')->value('id');

        // Before status history was tracked
        $historicEvent = Event::factory()->create(['type_id' => $typeId, 'start_date' => '2026-03-01 10:00:00', 'invitations_locked_at' => now()]);
        // After status history was tracked
        $eventA = Event::factory()->create(['type_id' => $typeId, 'start_date' => '2026-06-01 10:00:00', 'invitations_locked_at' => now()]);
        $eventB = Event::factory()->create(['type_id' => $typeId, 'start_date' => '2026-08-01 10:00:00', 'invitations_locked_at' => now()]);

        // Member since before all events
        $longtime = $this->createSinger([[SingerStatus::MEMBERS, '2025-01-01']]);
        // Active member, but attendance wasn't recorded for the historic event
        $untracked = $this->createSinger([[SingerStatus::MEMBERS, '2025-01-01']]);
        // Joined between event A and event B
        $newcomer = $this->createSinger([[SingerStatus::PROSPECTS, '2026-05-01'], [SingerStatus::MEMBERS, '2026-07-01']]);
        // Archived before event B
        $leaver = $this->createSinger([[SingerStatus::MEMBERS, '2025-01-01'], [SingerStatus::ARCHIVED_MEMBERS, '2026-07-01']]);
        // Never active during the reporting period
        $prospect = $this->createSinger([[SingerStatus::PROSPECTS, '2026-05-01']]);

        $this->attend($longtime, $historicEvent, 'present');
        $this->attend($leaver, $historicEvent, 'absent');
        // A "Not recorded" placeholder doesn't count as tracked attendance
        $this->attend($untracked, $historicEvent, 'unknown');
        $this->attend($longtime, $eventA, 'present');
        $this->attend($leaver, $eventA, 'late');
        // Recorded while not active, so ignored
        $this->attend($newcomer, $eventA, 'present');
        $this->attend($longtime, $eventB, 'late_deemed_absent');
        $this->attend($newcomer, $eventB, 'present');
        $this->attend($prospect, $eventB, 'present');

        $this->get(the_tenant_route('events.reports.attendance', [
            'filter' => [
                'type.id' => [$typeId],
                'starts_after' => '2026-01-01',
                'starts_before' => '2026-09-01',
            ],
        ]))
            ->assertOk()
            ->assertInertia(function (AssertableInertia $page) use ($historicEvent, $eventA, $eventB, $longtime, $untracked, $newcomer, $leaver, $prospect) {
                $props = $page->toArray()['props'];
                $events = collect($props['events'])->keyBy('id');
                $singers = collect($props['singers'])->keyBy('id');

                $this->assertEquals(5, $props['numSingers']);
                $this->assertEqualsCanonicalizing(
                    [$longtime->id, $untracked->id, $newcomer->id, $leaver->id, $prospect->id],
                    $singers->keys()->all(),
                );

                $this->assertTrue($events[$historicEvent->id]['isBeforeHistory']);
                $this->assertEqualsCanonicalizing([$longtime->id, $untracked->id, $leaver->id], $events[$historicEvent->id]['consideredSingerIds']);
                $this->assertEquals(1, $events[$historicEvent->id]['singersPresent']);
                $this->assertEquals(3, $events[$historicEvent->id]['numSingers']);
                $this->assertEquals(33, $events[$historicEvent->id]['percentPresent']);
                $this->assertEquals([
                    'present' => 1,
                    'late' => 0,
                    'absent' => 1,
                    'late_deemed_absent' => 0,
                    'unknown' => 1,
                ], $events[$historicEvent->id]['attendanceSummary']);

                $this->assertFalse($events[$eventA->id]['isBeforeHistory']);
                $this->assertEqualsCanonicalizing([$longtime->id, $leaver->id, $newcomer->id], $events[$eventA->id]['consideredSingerIds']);
                $this->assertEquals(3, $events[$eventA->id]['singersPresent']);
                $this->assertEquals(3, $events[$eventA->id]['numSingers']);
                $this->assertEquals([
                    'present' => 2,
                    'late' => 1,
                    'absent' => 0,
                    'late_deemed_absent' => 0,
                    'unknown' => 0,
                ], $events[$eventA->id]['attendanceSummary']);

                $this->assertEqualsCanonicalizing([$longtime->id, $newcomer->id, $prospect->id], $events[$eventB->id]['consideredSingerIds']);
                $this->assertEquals(2, $events[$eventB->id]['singersPresent']);
                $this->assertEquals(3, $events[$eventB->id]['numSingers']);
                $this->assertEquals([
                    'present' => 2,
                    'late' => 0,
                    'absent' => 0,
                    'late_deemed_absent' => 1,
                    'unknown' => 0,
                ], $events[$eventB->id]['attendanceSummary']);

                $this->assertEquals([3, 2, 66], $this->singerTotals($singers[$longtime->id]));
                $this->assertEquals([1, 0, 0], $this->singerTotals($singers[$untracked->id]));
                $this->assertEquals([2, 2, 100], $this->singerTotals($singers[$newcomer->id]));
                $this->assertEquals([2, 1, 50], $this->singerTotals($singers[$leaver->id]));
                $this->assertEquals([1, 1, 100], $this->singerTotals($singers[$prospect->id]));
            });
    }

    public function test_it_excludes_past_events_until_their_invitations_are_locked(): void
    {
        $this->actingAsRole('Admin');

        $typeId = EventType::where('title', 'Performance')->value('id');
        $unlockedEvent = Event::factory()->create([
            'type_id' => $typeId,
            'start_date' => tz_from_utc_to_tenant(now()->subDay())->toDateTimeString(),
            'invitations_locked_at' => null,
        ]);
        $lockedEvent = Event::factory()->create([
            'type_id' => $typeId,
            'start_date' => tz_from_utc_to_tenant(now()->subDay())->toDateTimeString(),
            'invitations_locked_at' => now(),
        ]);

        $this->get(the_tenant_route('events.reports.attendance', [
            'filter' => [
                'type.id' => [$typeId],
                'starts_after' => now()->subDays(2)->toDateString(),
                'starts_before' => now()->toDateString(),
            ],
        ]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('events', fn ($events) => collect($events)->pluck('id')->all() === [$lockedEvent->id])
            );

        expect($unlockedEvent->fresh()->invitations_locked_at)->toBeNull();
    }

    public function test_it_filters_singers_and_event_totals_by_voice_part(): void
    {
        $this->actingAsRole('Admin');

        $typeId = EventType::where('title', 'Rehearsal')->value('id');
        $event = Event::factory()->create(['type_id' => $typeId, 'start_date' => '2026-08-01 10:00:00', 'invitations_locked_at' => now()]);
        $soprano = VoicePart::factory()->create(['title' => 'Soprano']);
        $alto = VoicePart::factory()->create(['title' => 'Alto']);
        $sopranoSinger = $this->createSinger([[SingerStatus::MEMBERS, '2025-01-01']]);
        $altoSinger = $this->createSinger([[SingerStatus::MEMBERS, '2025-01-01']]);

        Enrolment::where('membership_id', $sopranoSinger->id)->update(['voice_part_id' => $soprano->id]);
        Enrolment::where('membership_id', $altoSinger->id)->update(['voice_part_id' => $alto->id]);
        $this->attend($sopranoSinger, $event, 'present');
        $this->attend($altoSinger, $event, 'absent');

        $this->get(the_tenant_route('events.reports.attendance', [
            'filter' => [
                'type.id' => [$typeId],
                'starts_after' => '2026-01-01',
                'starts_before' => '2026-09-01',
                'enrolments.voice_part_id' => [$soprano->id],
            ],
        ]))
            ->assertOk()
            ->assertInertia(function (AssertableInertia $page) use ($event, $sopranoSinger, $altoSinger): void {
                $props = $page->toArray()['props'];
                $events = collect($props['events'])->keyBy('id');

                $this->assertEquals([$sopranoSinger->id], collect($props['singers'])->pluck('id')->all());
                $this->assertEquals([$sopranoSinger->id], $events[$event->id]['consideredSingerIds']);
                $this->assertEquals(1, $events[$event->id]['numSingers']);
                $this->assertEquals(1, $events[$event->id]['singersPresent']);
                $this->assertArrayNotHasKey($altoSinger->id, collect($props['singers'])->keyBy('id'));
            });
    }

    /**
     * @param array<array{SingerStatus, string}> $statuses
     */
    private function createSinger(array $statuses): Membership
    {
        $singer = $this->createMembershipWithStatusHistory($statuses);

        Enrolment::factory()->create(['membership_id' => $singer->id, 'voice_part_id' => null]);

        return $singer;
    }

    private function attend(Membership $singer, Event $event, string $response): void
    {
        Attendance::factory()->create([
            'membership_id' => $singer->id,
            'event_id' => $event->id,
            'response' => $response,
        ]);
    }

    private function singerTotals(array $singer): array
    {
        return [$singer['numEvents'], $singer['timesPresent'], $singer['percentPresent']];
    }
}
