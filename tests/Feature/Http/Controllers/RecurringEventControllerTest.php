<?php

namespace Tests\Feature\Http\Controllers;

use App\Models\Event;
use App\Models\EventType;
use App\Models\Attendance;
use App\Models\Membership;
use App\Notifications\EventUpdated;
use Carbon\Carbon;
use Faker\Factory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use Illuminate\Support\Facades\Notification;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * @see \App\Http\Controllers\DeleteRecurringEventController
 */
class RecurringEventControllerTest extends TestCase
{
    use RefreshDatabase, WithFaker;

    protected function setUp(): void
    {
        parent::setUp();
    }

    public function test_destroy_for_single_deletes_one(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $parent = Event::factory()
            ->repeating()
            ->create();

        $first_child = $parent->repeat_children->first();

        $response = $this->get(the_tenant_route('events.recurring.delete', [$parent, 'mode' => 'single']));
        $response->assertRedirect(the_tenant_route('events.index'));

        // Assert parent deleted
        $this->assertSoftDeleted($parent);

        // Assert children still exist
        $this->assertDatabaseHas('events', [
            'id' => $first_child->id,
            'repeat_until' => tz_from_tenant_to_utc($parent->repeat_until)->format('Y-m-d H:i:s'),
        ]);

        // Assert parent ID changed
        $first_child->refresh();
        self::assertEquals($first_child->id, $first_child->repeat_parent_id);
    }

    public function test_destroy_for_all_deletes_all(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $parent = Event::factory()
            ->repeating()
            ->create();

        $first_child = $parent->repeat_children->first();
        $last_child = $parent->repeat_children->last();

        $response = $this->get(the_tenant_route('events.recurring.delete', [$parent, 'mode' => 'all']));
        $response->assertRedirect(the_tenant_route('events.index'));

        // Assert parent deleted
        $this->assertSoftDeleted($parent);

        // Assert children deleted
        $this->assertSoftDeleted($first_child);
        $this->assertSoftDeleted($last_child);
    }

    public function test_destroy_for_following_deletes_some(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $parent = Event::factory()
            ->repeating()
            ->create();

        $target = $parent->repeat_children[round($parent->repeat_children->count() / 2)];

        $prev_sibling = $target->prevRepeat();
        $next_sibling = $target->nextRepeat();
        $last_sibling = $parent->repeat_children->last();

        $response = $this->get(the_tenant_route('events.recurring.delete', [$target, 'mode' => 'following']));
        $response->assertRedirect(the_tenant_route('events.index'));

        // Assert target and following siblings deleted
        $this->assertSoftDeleted($target);
        $this->assertSoftDeleted($next_sibling);
        $this->assertSoftDeleted($last_sibling);

        // Assert earlier events intact
        $this->assertNotSoftDeleted($parent);
        $this->assertNotSoftDeleted($prev_sibling);

        // Assert series updated
        $parent->refresh();
        self::assertEquals($prev_sibling->call_time, $parent->repeat_until);
    }

    #[DataProvider('modeProvider')]
    public function test_edit_redirects_to_correct_edit_page($mode): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()
            ->repeating()
            ->create();
        self::assertGreaterThan(0, $event->repeat_children()->count());

        $response = $this->get(the_tenant_route('events.recurring.edit', [$event, 'mode' => $mode]));

        $edit_urls = [
            'single' => route('events.edit', ['event' => $event, 'mode' => $mode]),
            'following' => route('events.edit', ['event' => $event, 'mode' => $mode]),
            'all' => route('events.edit', ['event' => $event->repeat_parent, 'mode' => $mode]),
        ];
        $response->assertRedirect($edit_urls[$mode]);
    }

    #[DataProvider('eventProvider')]
    public function test_update_for_single_updates_one($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        // Initial state
        $parent = Event::factory()
            ->repeating()
            ->create();
        $target = $parent;
        $next_sibling = $target->nextRepeat();

        // Make the update request
        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $response = $this->put(the_tenant_route('events.recurring.update', [$target, 'single']), $request_data);
        $response->assertSessionHasNoErrors();

        // Assert target updated
        $this->assertDatabaseHas('events', $saved_data);
        $target->refresh();
        self::assertFalse($target->is_repeating);

        // Assert siblings not changed
        $this->assertDatabaseMissing('events', [
            'id' => $next_sibling->id,
            'title' => $saved_data['title'],
        ]);

        $response->assertRedirect(the_tenant_route('events.show', [$target]));
        Notification::assertNothingSent();
    }

    public function test_update_for_single_refuses_to_reschedule_a_started_occurrence(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAsRole('Events Team');

        $parent = Event::factory()->repeating()->create();
        $target = $parent->repeat_children()->latest('start_date')->firstOrFail();
        $target->forceFill([
            'call_time' => now()->subHours(2),
            'start_date' => now()->subHour(),
            'end_date' => now()->addHour(),
        ])->saveQuietly();
        $requestData = $this->recurringUpdateData($target);
        $requestData['call_time'] = now()->addDays(3)->format('Y-m-d H:i:s');
        $requestData['start_date'] = now()->addDays(3)->addHour()->format('Y-m-d H:i:s');
        $requestData['end_date'] = now()->addDays(3)->addHours(3)->format('Y-m-d H:i:s');
        $requestData['repeat_until'] = now()->addDays(10)->format('Y-m-d H:i:s');

        $this->put(the_tenant_route('events.recurring.update', [$target, 'single']), $requestData)
            ->assertRedirect()
            ->assertSessionHas('error', 'To protect attendance data, you cannot reschedule an occurrence that has started or has locked invitations.');

        $this->assertDatabaseHas('events', [
            'id' => $target->id,
            'start_date' => $target->getRawOriginal('start_date'),
            'is_repeating' => true,
        ]);
    }

    #[DataProvider('repeatingEventProvider')]
    public function test_update_for_all_updates_all($getData): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        // Create event. Skip factory so we can re-use the request data
        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $response = $this->post(the_tenant_route('events.store'), $request_data);
        $response->assertSessionHasNoErrors();
        Notification::fake();

        // Fetch the models we're testing
        $parent = Event::firstWhere('title', $request_data['title']);
        $first_child = $parent->repeat_children->first();
        $last_child = $parent->repeat_children->last();

        // Note: Dates aren't changing for this test.
        $request_data['title'] = 'New title';
        $saved_data['title'] = 'New title';

        // Make the update request
        $response = $this->put(the_tenant_route('events.recurring.update', [$parent, 'all']), $request_data);
        $response->assertSessionHasNoErrors();

        // Assert target updated
        $this->assertDatabaseHas('events', $saved_data);
        $parent->refresh();

        // Assert siblings changed but not regenerated
        $this->assertDatabaseHas('events', [
            'id' => $first_child->id,
            'title' => $saved_data['title'],
        ]);
        $this->assertDatabaseHas('events', [
            'id' => $last_child->id,
            'title' => $saved_data['title'],
        ]);

        $response->assertRedirect(the_tenant_route('events.show', [$parent]));
        Notification::assertNothingSent();
    }

    /** @todo Soft delete??? */
    #[DataProvider('repeatingEventProvider')]
    public function test_update_for_all_regenerates_all_when_dirty($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        // Initial state
        $parent = Event::factory()
            ->repeating()
            ->create();
        $target = $parent;
        $first_child = $parent->repeat_children->first();
        $last_child = $parent->repeat_children->last();

        // Make the update request.
        // Note: We specifically want to change the event dates.
        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $response = $this->put(the_tenant_route('events.recurring.update', [$target, 'all']), $request_data);
        $response->assertSessionHasNoErrors();

        // Assert target updated
        $this->assertDatabaseHas('events', $saved_data);

        // Assert siblings regenerated
        $this->assertSoftDeleted($first_child);
        $this->assertSoftDeleted($last_child);
        $target->refresh();
        $this->assertDatabaseHas('events', ['repeat_parent_id' => $target->id]);
        self::assertGreaterThan(0, $target->repeat_children->count());

        $response->assertRedirect(the_tenant_route('events.show', [$target]));
        Notification::assertNothingSent();
    }

    #[DataProvider('repeatingEventProvider')]
    public function test_update_for_following_updates_some($getData): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        // Create event. Skip factory so we can re-use the request data
        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $response = $this->post(the_tenant_route('events.store'), $request_data);
        $response->assertSessionHasNoErrors();
        Notification::fake();

        // Fetch the models we're testing
        $parent = Event::firstWhere('title', $request_data['title']);

        $target = $parent->repeat_children[round($parent->repeat_children->count() / 2)];
        $prev_sibling = $target->prevRepeat();
        $next_sibling = $target->nextRepeat();
        $last_sibling = $parent->repeat_children->last();

        // Make the update request
        $date_format = 'Y-m-d H:i:s';
        $request_data = array_merge($request_data, [
            'title' => 'New title',

            'call_time' => $target->call_time->format($date_format),
            'start_date' => $target->start_date->format($date_format),
            'end_date' => $target->end_date->format($date_format),
        ]);
        $saved_data['title'] = 'New title';
        $response = $this->put(the_tenant_route('events.recurring.update', [$target, 'following']), $request_data);
        $response->assertSessionHasNoErrors();

        // Assert target and siblings updated but not regenerated
        $this->assertDatabaseHas('events', [
            'id' => $target->id,
            'title' => $saved_data['title'],
        ]);
        $this->assertDatabaseHas('events', [
            'id' => $next_sibling->id,
            'title' => $saved_data['title'],
            'repeat_parent_id' => $target->id,
            'deleted_at' => null,
        ]);
        $this->assertDatabaseHas('events', [
            'id' => $last_sibling->id,
            'title' => $saved_data['title'],
            'repeat_parent_id' => $target->id,
            'deleted_at' => null,
        ]);

        // Assert earlier events intact
        $this->assertNotSoftDeleted($parent);
        $this->assertNotSoftDeleted($prev_sibling);

        // Assert series updated
        $parent->refresh();
        self::assertEquals($prev_sibling->call_time, $parent->repeat_until);

        $response->assertRedirect(the_tenant_route('events.show', [$target]));
        Notification::assertNothingSent();
    }

    public function test_update_for_future_occurrence_reconciles_targeting_and_preserves_recorded_responses(): void
    {
        $this->actingAsRole('Events Team');

        $event = Event::factory()->repeating()->create();
        $recordedMembership = Membership::factory()->create();
        $unknownMembership = Membership::factory()->create();
        $newMembership = Membership::factory()->create();
        $event->member_users()->sync([
            $recordedMembership->user_id,
            $unknownMembership->user_id,
        ]);
        Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $recordedMembership->id,
            'response' => 'present',
        ]);
        Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $unknownMembership->id,
            'response' => 'unknown',
        ]);

        $response = $this->put(
            the_tenant_route('events.recurring.update', [$event, 'single']),
            array_merge($this->recurringUpdateData($event), [
                'member_singer_ids' => [$newMembership->user_id],
            ]),
        );

        $response->assertSessionHasNoErrors()
            ->assertRedirect(the_tenant_route('events.show', [$event]));
        $this->assertDatabaseHas('attendances', [
            'event_id' => $event->id,
            'membership_id' => $recordedMembership->id,
            'response' => 'present',
        ]);
        $this->assertDatabaseMissing('attendances', [
            'event_id' => $event->id,
            'membership_id' => $unknownMembership->id,
        ]);
        $this->assertDatabaseHas('attendances', [
            'event_id' => $event->id,
            'membership_id' => $newMembership->id,
            'response' => 'unknown',
        ]);
    }

    public function test_update_for_started_occurrence_locks_invitations_and_notifies_new_live_targets_only(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAsRole('Events Team');

        $event = Event::factory()->repeating()->create([
            'call_time' => now()->subDays(2),
            'start_date' => now()->subDays(2)->addHour(),
            'end_date' => now()->subDays(2)->addHours(3),
        ]);
        $oldMembership = Membership::factory()->create();
        $newMembership = Membership::factory()->create();
        $event->member_users()->sync([$oldMembership->user_id]);
        Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $oldMembership->id,
            'response' => 'present',
        ]);
        Notification::fake();

        $response = $this->put(
            the_tenant_route('events.recurring.update', [$event, 'single']),
            array_merge($this->recurringUpdateData($event), [
                'member_singer_ids' => [$newMembership->user_id],
                'send_notification' => true,
                'notification_message' => 'Updated event details',
            ]),
        );

        $response->assertSessionHasNoErrors()
            ->assertRedirect(the_tenant_route('events.show', [$event]));
        $event->refresh();
        self::assertNotNull($event->invitations_locked_at);
        $this->assertDatabaseHas('attendances', [
            'event_id' => $event->id,
            'membership_id' => $oldMembership->id,
            'response' => 'present',
        ]);
        $this->assertDatabaseMissing('attendances', [
            'event_id' => $event->id,
            'membership_id' => $newMembership->id,
        ]);
        Notification::assertSentTo($newMembership->user, EventUpdated::class);
        Notification::assertNotSentTo($oldMembership->user, EventUpdated::class);
    }

    public function test_update_for_all_refuses_to_reschedule_a_locked_occurrence(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAsRole('Events Team');

        $event = Event::factory()->repeating()->create();
        $child = $event->repeat_children()->firstOrFail();
        $child->forceFill(['invitations_locked_at' => now()])->saveQuietly();
        $requestData = $this->recurringUpdateData($event);
        $requestData['call_time'] = now()->addDays(3)->format('Y-m-d H:i:s');
        $requestData['start_date'] = now()->addDays(3)->addHour()->format('Y-m-d H:i:s');
        $requestData['end_date'] = now()->addDays(3)->addHours(3)->format('Y-m-d H:i:s');
        $requestData['repeat_until'] = now()->addDays(10)->format('Y-m-d H:i:s');

        $response = $this->put(
            the_tenant_route('events.recurring.update', [$event, 'all']),
            $requestData,
        );

        $response->assertRedirect()
            ->assertSessionHas('error', 'To protect attendance data, you cannot reschedule an occurrence that has started or has locked invitations.');
        $this->assertModelExists($child);
        $this->assertDatabaseHas('events', [
            'id' => $child->id,
            'deleted_at' => null,
        ]);
    }

    public function test_update_for_all_applies_targeting_by_occurrence_lifecycle(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAsRole('Events Team');

        $event = Event::factory()->repeating()->create();
        $startedOccurrence = $event->repeat_children()->oldest('start_date')->firstOrFail();
        $futureOccurrence = $event->repeat_children()->latest('start_date')->firstOrFail();
        $memberships = Membership::factory()->count(2)->create();
        $this->lockStartedOccurrence($startedOccurrence, $memberships->first());
        $this->createAttendanceRecord($futureOccurrence, $memberships->first(), 'unknown');
        $event->member_users()->sync([$memberships->first()->user_id]);
        Notification::fake();

        $this->putRecurringUpdate($event, 'all', [
            'member_singer_ids' => [$memberships->last()->user_id],
            'send_notification' => true,
            'notification_message' => 'Updated recurring event',
        ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(the_tenant_route('events.show', [$event]));

        $this->assertAttendanceRecord($startedOccurrence, $memberships->first(), 'present');
        $this->assertNoAttendanceRecord($startedOccurrence, $memberships->last());
        $this->assertNoAttendanceRecord($futureOccurrence, $memberships->first());
        $this->assertAttendanceRecord($futureOccurrence, $memberships->last(), 'unknown');
        Notification::assertSentTo($memberships->last()->user, EventUpdated::class);
        Notification::assertNotSentTo($memberships->first()->user, EventUpdated::class);
    }

    public function test_update_for_following_applies_targeting_to_started_selected_occurrence(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAsRole('Events Team');

        $event = Event::factory()->repeating()->create();
        $startedOccurrence = $event->repeat_children()->latest('start_date')->firstOrFail();
        $startedOccurrence->forceFill([
            'start_date' => $startedOccurrence->call_time->copy()->addHour(),
            'repeat_until' => $startedOccurrence->call_time->copy()->addDays(10),
            'invitations_locked_at' => now(),
        ])->saveQuietly();
        $this->travelTo($startedOccurrence->start_date->copy()->addHour());
        $memberships = Membership::factory()->count(2)->create();
        $this->createAttendanceRecord($startedOccurrence, $memberships->first(), 'present');
        $startedOccurrence->member_users()->sync([$memberships->first()->user_id]);
        Notification::fake();

        $this->putRecurringUpdate($startedOccurrence, 'following', [
            'member_singer_ids' => [$memberships->last()->user_id],
            'send_notification' => true,
            'notification_message' => 'Updated following events',
        ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(the_tenant_route('events.show', [$startedOccurrence]));

        $this->assertAttendanceRecord($startedOccurrence, $memberships->first(), 'present');
        $this->assertNoAttendanceRecord($startedOccurrence, $memberships->last());
        Notification::assertSentTo($memberships->last()->user, EventUpdated::class);
        Notification::assertNotSentTo($memberships->first()->user, EventUpdated::class);
    }

    public function test_update_for_following_refuses_to_reschedule_a_locked_occurrence(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAsRole('Events Team');

        $target = Event::factory()->repeating()->create()->repeat_children()->latest('start_date')->firstOrFail();
        $target->forceFill(['invitations_locked_at' => now()])->saveQuietly();
        $requestData = $this->recurringUpdateData($target);
        $requestData['call_time'] = now()->addDays(3)->format('Y-m-d H:i:s');
        $requestData['start_date'] = now()->addDays(3)->addHour()->format('Y-m-d H:i:s');
        $requestData['end_date'] = now()->addDays(3)->addHours(3)->format('Y-m-d H:i:s');
        $requestData['repeat_until'] = now()->addDays(10)->format('Y-m-d H:i:s');

        $response = $this->put(
            the_tenant_route('events.recurring.update', [$target, 'following']),
            $requestData,
        );

        $response->assertRedirect()
            ->assertSessionHas('error', 'To protect attendance data, you cannot reschedule an occurrence that has started or has locked invitations.');
        $this->assertDatabaseHas('events', [
            'id' => $target->id,
            'deleted_at' => null,
        ]);
    }

    private function lockStartedOccurrence(Event $occurrence, Membership $membership): void
    {
        $occurrence->forceFill([
            'call_time' => now()->subHours(2),
            'start_date' => now()->subHour(),
            'invitations_locked_at' => now(),
        ])->saveQuietly();

        $this->createAttendanceRecord($occurrence, $membership, 'present');
    }

    private function createAttendanceRecord(Event $occurrence, Membership $membership, string $response): void
    {
        Attendance::factory()->create([
            'event_id' => $occurrence->id,
            'membership_id' => $membership->id,
            'response' => $response,
        ]);
    }

    private function assertAttendanceRecord(Event $occurrence, Membership $membership, string $response): void
    {
        $this->assertDatabaseHas('attendances', [
            'event_id' => $occurrence->id,
            'membership_id' => $membership->id,
            'response' => $response,
        ]);
    }

    private function assertNoAttendanceRecord(Event $occurrence, Membership $membership): void
    {
        $this->assertDatabaseMissing('attendances', [
            'event_id' => $occurrence->id,
            'membership_id' => $membership->id,
        ]);
    }

    private function putRecurringUpdate(Event $event, string $mode, array $overrides = []): TestResponse
    {
        return $this->put(
            the_tenant_route('events.recurring.update', [$event, $mode]),
            array_merge($this->recurringUpdateData($event), $overrides),
        );
    }

    #[DataProvider('repeatingEventProvider')]
    public function test_update_for_following_regenerates_some_when_dirty($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        // Initial state
        $parent = Event::factory()
            ->repeating()
            ->create();
        $parent->load('repeat_children');
        $target = $parent->repeat_children[round($parent->repeat_children->count() / 2)];
        $target->load('repeat_children');
        $prev_sibling = $target->prevRepeat();
        $next_sibling = $target->nextRepeat();
        $last_sibling = $parent->repeat_children->last();

        // Make the update request
        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $response = $this->put(the_tenant_route('events.recurring.update', [$target, 'following']), $request_data);
        $response->assertSessionHasNoErrors();

        // Assert target updated
        $this->assertDatabaseHas('events', [
            'id' => $target->id,
            'title' => $saved_data['title'],
        ]);

        // Assert following siblings regenerated
        $target->refresh();
        $this->assertSoftDeleted($next_sibling);
        $this->assertSoftDeleted($last_sibling);
        $this->assertSoftDeleted($last_sibling);
        $this->assertDatabaseHas('events', ['repeat_parent_id' => $target->id]);
        self::assertGreaterThan(0, $target->repeat_children->count());

        // Assert earlier events intact
        $this->assertNotSoftDeleted($parent);
        $this->assertNotSoftDeleted($prev_sibling);

        // Assert series updated
        $parent->refresh();
        self::assertEquals($prev_sibling->call_time, $parent->repeat_until);

        $response->assertRedirect(the_tenant_route('events.show', [$target]));
        Notification::assertNothingSent();
    }

    public static function modeProvider(): array
    {
        return [
            'single' => ['single'],
            'following' => ['following'],
            'all' => ['all'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function recurringUpdateData(Event $event): array
    {
        return [
            'title' => $event->title,
            'type_id' => $event->type_id,
            'call_time' => $event->call_time->format('Y-m-d H:i:s'),
            'start_date' => $event->start_date->format('Y-m-d H:i:s'),
            'end_date' => $event->end_date->format('Y-m-d H:i:s'),
            'is_repeating' => true,
            'repeat_frequency_unit' => $event->repeat_frequency_unit,
            'repeat_until' => $event->repeat_until->format('Y-m-d H:i:s'),
        ];
    }

    public static function eventProvider(): array
    {
        return [
            'randomised' => [
                function () {
                    $faker = Factory::create();
                    $faker->seed(1001);

                    $date_format = 'Y-m-d H:i:s';
                    $call_time = Carbon::instance($faker->dateTimeBetween('now', '+1 year'));
                    $start_time = (clone $call_time)->addHour();
                    $end_time = (clone $start_time)->addHours(2);

                    $request_data = [
                        'title' => $faker->sentence(6, true),
                        'call_time' => $call_time->format($date_format),
                        'start_date' => $start_time->format($date_format),
                        'end_date' => $end_time->format($date_format),
                        'location_name' => $faker->sentence(3, true),
                        'location_address' => $faker->address(), // @todo Use random REAL address for map testing (https://github.com/nonsapiens/addressfactory)
                        'description' => $faker->optional()->sentence(),
                        'type_id' => EventType::where('title', 'Rehearsal')->value('id'),
                    ];

                    return [
                        'request' => $request_data,
                        'saved' => [
                            'title' => $request_data['title'],
                            'call_time' => tz_from_tenant_to_utc($request_data['call_time'])->format($date_format),
                            'start_date' => tz_from_tenant_to_utc($request_data['start_date'])->format($date_format),
                            'end_date' => tz_from_tenant_to_utc($request_data['end_date'])->format($date_format),
                            'location_name' => $request_data['location_name'],
                            'location_address' => $request_data['location_address'],
                            'description' => $request_data['description'],
                            'type_id' => $request_data['type_id'],
                        ],
                    ];
                },
            ],
        ];
    }

    public static function repeatingEventProvider(): array
    {
        return [
            [
                function () {
                    $faker = Factory::create();
                    $faker->seed(1002);

                    $date_format = 'Y-m-d H:i:s';
                    $call_time = Carbon::instance($faker->dateTimeBetween('now', '+1 year'));
                    $start_time = (clone $call_time)->addHour();
                    $end_time = (clone $start_time)->addHours(2);

                    $total_repeats = $faker->numberBetween(4, 20);
                    $repeat_unit = $faker->randomElement(['days', 'weeks', 'months']);

                    $request_data = [
                        'title' => $faker->sentence(6, true),
                        'call_time' => $call_time->format($date_format),
                        'start_date' => $start_time->format($date_format),
                        'end_date' => $end_time->format($date_format),
                        'location_name' => $faker->sentence(3, true),
                        'location_address' => $faker->address(), // @todo Use random REAL address for map testing (https://github.com/nonsapiens/addressfactory)
                        'description' => $faker->optional()->sentence(),
                        'type_id' => EventType::where('title', 'Rehearsal')->value('id'),

                        'is_repeating' => true,
                        'repeat_frequency_unit' => $repeat_unit,
                        'repeat_until' => $call_time
                            ->clone()
                            ->add($total_repeats.' '.$repeat_unit)
                            ->format($date_format),
                    ];

                    return [
                        'request' => $request_data,
                        'saved' => [
                            'title' => $request_data['title'],
                            'call_time' => tz_from_tenant_to_utc($request_data['call_time'])->format($date_format),
                            'start_date' => tz_from_tenant_to_utc($request_data['start_date'])->format($date_format),
                            'end_date' => tz_from_tenant_to_utc($request_data['end_date'])->format($date_format),
                            'location_name' => $request_data['location_name'],
                            'location_address' => $request_data['location_address'],
                            'description' => $request_data['description'],
                            'type_id' => $request_data['type_id'],

                            'repeat_until' => tz_from_tenant_to_utc($request_data['repeat_until']),
                        ],
                    ];
                },
            ],
        ];
    }
}
