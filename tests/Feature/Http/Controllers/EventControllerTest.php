<?php

namespace Tests\Feature\Http\Controllers;

use App\Enums\SingerStatus;
use App\Features\ForumFeature;
use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\EventType;
use App\Models\ForumCategory;
use App\Models\ForumTopic;
use App\Models\Membership;
use App\Models\Role;
use App\Models\Rsvp;
use App\Models\User;
use App\Notifications\EventCreated;
use App\Notifications\EventUpdated;
use Carbon\Carbon;
use Faker\Factory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia;
use Notification;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * @see \App\Http\Controllers\EventController
 */
class EventControllerTest extends TestCase
{
    use RefreshDatabase, WithFaker;

    public function test_create_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $this->get(the_tenant_route('events.create'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Create')
                ->has('types')
                ->has('ensembles')
            );
    }

    public function test_edit_preserves_the_recurring_event_mode(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));
        $event = Event::factory()->repeating()->create();

        $this->get(the_tenant_route('events.edit', [$event]).'?mode=following')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Edit')
                ->where('mode', 'following')
            );
    }

    public function test_destroy_redirects_to_index(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create();

        $this->delete(the_tenant_route('events.destroy', [$event]))
            ->assertRedirect(the_tenant_route('events.index'));

        $this->assertSoftDeleted($event);
    }

    public function test_update_refuses_to_reschedule_a_started_event(): void
    {
        $this->travelTo('2026-01-01 12:00:00');
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create([
            'call_time' => tz_from_utc_to_tenant(now()->subHours(2))->toDateTimeString(),
            'start_date' => tz_from_utc_to_tenant(now()->subHour())->toDateTimeString(),
            'end_date' => tz_from_utc_to_tenant(now()->addHour())->toDateTimeString(),
        ]);
        $requestData = [
            'title' => $event->title,
            'type_id' => $event->type_id,
            'call_time' => now()->addDay()->format('Y-m-d H:i:s'),
            'start_date' => now()->addDay()->addHour()->format('Y-m-d H:i:s'),
            'end_date' => now()->addDay()->addHours(3)->format('Y-m-d H:i:s'),
            'is_repeating' => false,
        ];

        $this->put(the_tenant_route('events.update', [$event]), $requestData)
            ->assertRedirect()
            ->assertSessionHas('error', 'To protect attendance data, you cannot reschedule an occurrence that has started or has locked invitations.');

        $this->assertDatabaseHas('events', [
            'id' => $event->id,
            'start_date' => $event->getRawOriginal('start_date'),
        ]);
    }

    public function test_edit_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create();

        $this->get(the_tenant_route('events.edit', [$event]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Edit')
                ->has('event')
                ->has('types')
                ->has('ensembles')
            );
    }

    public function test_index_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $this->get(the_tenant_route('events.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Index')
                ->has('events')
                ->has('eventTypes')
                ->has('userEnsemblesCount')
                ->has('ensembles')
                ->has('calendarSyncUrl')
            );
    }

    public function test_calendar_view_includes_the_calendar_sync_url(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $this->get(the_tenant_route('events.calendar.month'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Calendar/Month')
                ->has('calendarSyncUrl')
            );
    }

    public function test_user_can_view_event_in_their_ensemble(): void
    {
        $user = $this->createUserWithRole('User');
        $ensemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $ensemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $event = Event::factory()->create();
        $event->ensembles()->attach($ensemble);

        $this->actingAs($user);

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertOk();
    }

    public function test_event_show_includes_the_self_check_in_url_for_attendance_managers(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create();

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Show')
                ->where('individualCheckInUrl', fn ($url) => str_contains($url, '/events/' . $event->id . '/check-ins'))
            );
    }

    public function test_event_show_includes_member_targeting_relations(): void
    {
        $eventManager = $this->createUserWithRole('Events Team');
        $targetedMember = Membership::factory()->create();
        $role = Role::factory()->create(['name' => 'Section Leader']);
        $voicePart = \App\Models\VoicePart::factory()->create(['title' => 'Alto', 'colour' => 'blue']);
        $ensemble = Ensemble::factory()->create(['name' => 'Chamber Choir']);
        $event = Event::factory()->create();
        $event->ensembles()->attach($ensemble);
        $event->syncMemberTargets([
            'member_singer_ids' => [$targetedMember->user_id],
            'member_role_ids' => [$role->id],
            'member_voice_part_ids' => [$voicePart->id],
        ]);

        $this->actingAs($eventManager)
            ->get(the_tenant_route('events.show', [$event]))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('event.member_users.0.name', $targetedMember->user->name)
                ->where('event.member_roles.0.name', 'Section Leader')
                ->where('event.member_voice_parts.0.title', 'Alto')
                ->where('event.ensembles.0.name', 'Chamber Choir')
            );
    }

    public function test_event_show_includes_only_discussions_from_visible_channels_attached_to_the_event(): void
    {
        ForumFeature::setTenantEnabled(tenant(), true);

        $user = $this->createUserWithRole('User');
        $ensemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $ensemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $event = Event::factory()->create();
        $event->ensembles()->attach($ensemble);

        $visibleCategory = ForumCategory::factory()->create();
        $visibleTopic = ForumTopic::factory()->create([
            'forum_category_id' => $visibleCategory->id,
            'membership_id' => $user->membership->id,
        ]);
        $visibleTopic->attachable()->associate($event);
        $visibleTopic->save();

        $restrictedCategory = ForumCategory::factory()->create(['is_choir_wide' => false]);
        $restrictedTopic = ForumTopic::factory()->create([
            'forum_category_id' => $restrictedCategory->id,
            'membership_id' => $user->membership->id,
        ]);
        $restrictedTopic->attachable()->associate($event);
        $restrictedTopic->save();

        $otherEvent = Event::factory()->create();
        $unrelatedTopic = ForumTopic::factory()->create([
            'forum_category_id' => $visibleCategory->id,
            'membership_id' => $user->membership->id,
        ]);
        $unrelatedTopic->attachable()->associate($otherEvent);
        $unrelatedTopic->save();

        $this->actingAs($user)
            ->get(the_tenant_route('events.show', [$event]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Show')
                ->has('discussionTopics', 1)
                ->where('discussionTopics.0.id', $visibleTopic->id)
                ->where('topicCategories.0.id', $visibleCategory->id)
                ->where('topicCategories.0.title', $visibleCategory->title)
            );
    }

    public function test_event_show_omits_discussion_data_when_forum_is_disabled(): void
    {
        $user = $this->createUserWithRole('User');
        $ensemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $ensemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $event = Event::factory()->create();
        $event->ensembles()->attach($ensemble);

        $category = ForumCategory::factory()->create();
        $topic = ForumTopic::factory()->create([
            'forum_category_id' => $category->id,
            'membership_id' => $user->membership->id,
        ]);
        $topic->attachable()->associate($event);
        $topic->save();

        $this->actingAs($user)
            ->get(the_tenant_route('events.show', [$event]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('forumEnabled', false)
                ->where('discussionTopics', [])
                ->where('topicCategories', [])
                ->where('mentionableSingersByCategory', [])
            );
    }

    public function test_user_cannot_view_event_in_different_ensemble(): void
    {
        $user = $this->createUserWithRole('User');
        $userEnsemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $userEnsemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $otherEnsemble = Ensemble::factory()->create();
        $event = Event::factory()->create();
        $event->ensembles()->attach($otherEnsemble);

        $this->actingAs($user);

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertForbidden();
    }

    public function test_music_team_can_view_any_ensemble_event(): void
    {
        $user = $this->createUserWithRole('Events Team');
        $ensemble = Ensemble::factory()->create();
        $event = Event::factory()->create();
        $event->ensembles()->attach($ensemble);

        $this->actingAs($user);

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertOk();
    }

    public function test_index_filters_by_ensemble(): void
    {
        $user = $this->createUserWithRole('User');
        $ensemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $ensemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $eventInEnsemble = Event::factory()->create(['title' => 'In Ensemble', 'start_date' => now()->addDay()]);
        $eventInEnsemble->ensembles()->attach($ensemble);

        $eventNotInEnsemble = Event::factory()->create(['title' => 'Not In Ensemble', 'start_date' => now()->addDays(2)]);
        $otherEnsemble = Ensemble::factory()->create();
        $eventNotInEnsemble->ensembles()->attach($otherEnsemble);

        $eventNoEnsemble = Event::factory()->create(['title' => 'No Ensemble', 'start_date' => now()->addDays(3)]);

        $this->actingAs($user);

        // Test automatic filtering (user only sees what they have access to)
        $this->get(the_tenant_route('events.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('events.data', 2)
                ->where('events.data.0.title', 'In Ensemble')
                ->where('events.data.1.title', 'No Ensemble')
                ->has('ensembles', 1)
            );

        // Test explicit filter
        $this->get(the_tenant_route('events.index', ['filter' => ['ensembles.id' => $ensemble->id]]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('events.data', 1)
                ->has('events.data.0.my_rsvp')
                ->where('events.data.0.title', 'In Ensemble')
            );
    }

    public function test_calendar_feed_is_signed_and_filters_assigned_events_to_the_users_ensembles(): void
    {
        $userEnsemble = Ensemble::factory()->create();
        $otherEnsemble = Ensemble::factory()->create();
        $user = $this->createUserWithRole('User');
        $user->membership->enrolments()->create(['ensemble_id' => $userEnsemble->id]);

        $includedEvent = Event::factory()->create(['title' => 'Included event']);
        $includedEvent->ensembles()->attach($userEnsemble);
        $excludedEvent = Event::factory()->create(['title' => 'Excluded event']);
        $excludedEvent->ensembles()->attach($otherEnsemble);
        Event::factory()->create(['title' => 'Unassigned event']);

        $url = URL::signedRoute('events.feed', [
            'tenant' => tenant('id'),
            'user' => Crypt::encryptString((string) $user->id),
        ]);

        $this->get($url)
            ->assertOk()
            ->assertHeader('Content-Type', 'text/calendar; charset=utf-8')
            ->assertSee('Included event')
            ->assertDontSee('Excluded event')
            ->assertSee('Unassigned event');
    }

    public function test_calendar_feed_contains_all_events_when_the_organisation_has_one_ensemble(): void
    {
        Ensemble::factory()->create();
        $user = $this->createUserWithRole('User');
        Event::factory()->create(['title' => 'First event']);
        Event::factory()->create(['title' => 'Second event']);
        $assignedEvent = Event::factory()->create(['title' => 'Assigned event']);
        $assignedEvent->ensembles()->attach(Ensemble::firstOrFail());

        $url = URL::signedRoute('events.feed', [
            'tenant' => tenant('id'),
            'user' => Crypt::encryptString((string) $user->id),
        ]);

        $this->get($url)
            ->assertOk()
            ->assertSee('First event')
            ->assertSee('Second event')
            ->assertSee('Assigned event');
    }

    public function test_legacy_calendar_feed_warns_users_before_the_compatibility_deadline(): void
    {
        $this->travelTo('2026-12-24 12:00:00');

        $event = Event::factory()->create([
            'title' => 'Legacy event',
            'description' => 'Original event description',
        ]);

        $this->get(the_tenant_route('events.feed'))
            ->assertOk()
            ->assertSee('⚠ Legacy event')
            ->assertSee('This version of the calendar sync will stop working December')
            ->assertDontSee('Original event description');
    }

    public function test_legacy_calendar_feed_expires_after_the_compatibility_deadline(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-25 00:00:01'));

        try {
            $this->get(the_tenant_route('events.feed'))->assertForbidden();
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_it_shows_the_users_rsvp_for_an_event(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create();

        Rsvp::factory()->create([
            'response' => 'no',
            'membership_id' => Auth::user()->membership->id,
            'event_id' => $event->id,
        ]);

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Events/Show')
                ->has('event.my_rsvp')
                ->where('event.my_rsvp.response',  'no')
                ->has('individualCheckInUrl')
                ->has('rsvpCount.yes')
                ->has('voicePartsRsvpCount.yes')
                ->has('attendanceCount.present')
                ->has('voicePartsAttendanceCount.present')
                ->has('addToCalendarLinks.google')
            );
    }

    public function test_show_attendance_counts_only_singers_who_were_active_members_at_the_time(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create(['start_date' => '2026-06-01 10:00:00']);

        $present = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
        // No longer active, but was at the time
        $this->createMembershipWithStatusHistory([
            [SingerStatus::MEMBERS, '2025-01-01'],
            [SingerStatus::ARCHIVED_MEMBERS, '2026-07-01'],
        ]);
        // Joined after the event
        $newcomer = $this->createMembershipWithStatusHistory([
            [SingerStatus::PROSPECTS, '2026-05-01'],
            [SingerStatus::MEMBERS, '2026-07-01'],
        ]);

        $event->attendances()->create(['membership_id' => $present->id, 'response' => 'present']);
        $event->attendances()->create(['membership_id' => $newcomer->id, 'response' => 'absent']);

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('attendanceCount.present', 1)
                ->where('attendanceCount.absent', 0)
                ->where('attendanceCount.unknown', 1)
            );
    }

    public function test_show_attendance_counts_only_recorded_attendance_before_status_history_was_tracked(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create(['start_date' => '2026-03-01 10:00:00']);

        $archived = $this->createMembershipWithStatusHistory([[SingerStatus::ARCHIVED_MEMBERS, '2025-01-01']]);
        $notRecorded = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
        $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);

        $event->attendances()->create(['membership_id' => $archived->id, 'response' => 'present']);
        $event->attendances()->create(['membership_id' => $notRecorded->id, 'response' => 'unknown']);

        $this->get(the_tenant_route('events.show', [$event]))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('attendanceCount.present', 1)
                ->where('attendanceCount.unknown', 0)
            );
    }

    #[DataProvider('eventProvider')]
    public function test_store_redirects_to_show($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $response = $this->post(the_tenant_route('events.store'), $request_data);

        $response->assertSessionHasNoErrors();
        $this->assertDatabaseHas('events', $saved_data);

        $event = Event::firstWhere('title', $saved_data['title']);
        $response->assertRedirect(the_tenant_route('events.show', [$event]));
    }

    #[DataProvider('eventProvider')]
    public function test_store_sends_notification($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $request_data['notification_message'] = 'This created-event note should be ignored.';
        $response = $this->post(the_tenant_route('events.store'), $request_data);

        $response->assertSessionHasNoErrors();

        $this->assertDatabaseHas('events', ['title' => $saved_data['title']]);

        Notification::assertSentTo(auth()->user(), EventCreated::class, fn (EventCreated $notification): bool =>
            !str_contains($notification->toMail(auth()->user())->render(), 'This created-event note should be ignored.')
        );
    }

    public function test_store_saves_singer_targets_and_notifies_only_the_selected_members(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));
        $targetedMember = Membership::factory()->create();
        $excludedMember = Membership::factory()->create();
        Notification::fake();
        $callTime = now()->addDays(2);

        $this->post(the_tenant_route('events.store'), [
            'title' => 'Targeted rehearsal',
            'type_id' => EventType::where('title', 'Rehearsal')->value('id'),
            'call_time' => $callTime->format('Y-m-d H:i:s'),
            'start_date' => $callTime->copy()->addHour()->format('Y-m-d H:i:s'),
            'end_date' => $callTime->copy()->addHours(3)->format('Y-m-d H:i:s'),
            'member_singer_ids' => [$targetedMember->user_id],
        ])->assertSessionHasNoErrors();

        $event = Event::firstWhere('title', 'Targeted rehearsal');
        $this->assertDatabaseHas('event_member_targets', [
            'event_id' => $event->id,
            'memberable_type' => User::class,
            'memberable_id' => (string) $targetedMember->user_id,
        ]);
        Notification::assertSentTo($targetedMember->user, EventCreated::class);
        Notification::assertNotSentTo($excludedMember->user, EventCreated::class);
    }

    public function test_store_rejects_singer_status_targets(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));
        $callTime = now()->addDays(2);

        $this->post(the_tenant_route('events.store'), [
            'title' => 'Event with a status target',
            'type_id' => EventType::where('title', 'Rehearsal')->value('id'),
            'call_time' => $callTime->format('Y-m-d H:i:s'),
            'start_date' => $callTime->copy()->addHour()->format('Y-m-d H:i:s'),
            'end_date' => $callTime->copy()->addHours(3)->format('Y-m-d H:i:s'),
            'member_singer_statuses' => ['archived-members'],
        ])->assertSessionHasErrors('member_singer_statuses');
    }

    public function test_non_targeted_members_cannot_view_an_event(): void
    {
        $role = Role::create(['name' => 'Event audience viewer', 'abilities' => ['events_view']]);
        $targetedMember = Membership::factory()->create();
        $excludedMember = Membership::factory()->create();
        $targetedMember->roles()->attach($role);
        $excludedMember->roles()->attach($role);
        $event = Event::factory()->create();
        $event->syncMemberTargets(['member_singer_ids' => [$targetedMember->user_id]]);

        $this->actingAs($targetedMember->user)
            ->get(the_tenant_route('events.show', [$event]))
            ->assertOk();

        $this->actingAs($excludedMember->user)
            ->get(the_tenant_route('events.show', [$event]))
            ->assertForbidden();
    }

    #[DataProvider('eventProvider')]
    public function test_store_does_not_send_notification_when_disabled(\Closure $getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $request_data['send_notification'] = false;
        $this->post(the_tenant_route('events.store'), $request_data)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('events', $saved_data);
        Notification::assertNothingSent();
    }

    /**
     * @todo simplify data setup
     */
    #[DataProvider('eventProvider')]
    public function test_store_creates_repeat_children($getData): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $date_format = 'Y-m-d H:i:s';

        $faker = Factory::create();

        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $total_repeats = $faker->numberBetween(2, 20);
        $repeat_unit = $faker->randomElement(['days', 'weeks', 'months']);
        $request_data = array_merge($request_data, [
            'is_repeating' => true,
            'repeat_frequency_unit' => $repeat_unit,
            'repeat_until' => Carbon::create($request_data['call_time'])
                ->add($total_repeats.' '.$repeat_unit)
                ->format($date_format),
        ]);

        $response = $this->post(the_tenant_route('events.store'), $request_data);
        $response->assertSessionHasNoErrors();

        $saved_data = array_merge($request_data, [
            'repeat_until' => tz_from_tenant_to_utc($request_data['repeat_until'])->format($date_format),
        ]);

        // Parent
        $this->assertDatabaseHas(
            'events',
            array_merge($saved_data, [
                'call_time' => tz_from_tenant_to_utc($request_data['call_time'])->format($date_format),
                'start_date' => tz_from_tenant_to_utc($request_data['start_date'])->format($date_format),
                'end_date' => tz_from_tenant_to_utc($request_data['end_date'])->format($date_format),
            ]),
        );

        // Total Children
        $this->assertDatabaseCount('events', 1 + $total_repeats);

        // Check child 1
        $this->assertDatabaseHas(
            'events',
            array_merge($saved_data, [
                'call_time' => tz_from_tenant_to_utc($saved_data['call_time'])
                    ->clone()
                    ->add('1 '.$repeat_unit)
                    ->format($date_format),
                'start_date' => tz_from_tenant_to_utc($saved_data['start_date'])
                    ->clone()
                    ->add('1 '.$repeat_unit)
                    ->format($date_format),
                'end_date' => tz_from_tenant_to_utc($saved_data['end_date'])
                    ->clone()
                    ->add('1 '.$repeat_unit)
                    ->format($date_format),
            ]),
        );

        // Check child 2
        $this->assertDatabaseHas(
            'events',
            array_merge($saved_data, [
                'call_time' => tz_from_tenant_to_utc($saved_data['call_time'])
                    ->clone()
                    ->add('2 '.$repeat_unit)
                    ->format($date_format),
                'start_date' => tz_from_tenant_to_utc($saved_data['start_date'])
                    ->clone()
                    ->add('2 '.$repeat_unit)
                    ->format($date_format),
                'end_date' => tz_from_tenant_to_utc($saved_data['end_date'])
                    ->clone()
                    ->add('2 '.$repeat_unit)
                    ->format($date_format),
            ]),
        );

        $event = Event::firstWhere('title', $request_data['title']);
        $response->assertRedirect(the_tenant_route('events.show', [$event]));
    }

    #[DataProvider('eventProvider')]
    public function test_update_redirects_to_show($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create();
        $ensemble = Ensemble::factory()->create();

        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $request_data['ensembles'] = [$ensemble->id];

        $response = $this->put(the_tenant_route('events.update', [$event]), $request_data);

        $response->assertSessionHasNoErrors();
        $this->assertDatabaseHas('events', $saved_data);
        $this->assertDatabaseHas('ensemble_event', [
            'event_id' => $event->id,
            'ensemble_id' => $ensemble->id,
        ]);
        $response->assertRedirect(the_tenant_route('events.show', [$event]));
        Notification::assertNothingSent();
    }

    #[DataProvider('eventProvider')]
    public function test_update_sends_notification($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));

        $event = Event::factory()->create();

        ['request' => $request_data, 'saved' => $saved_data] = $getData();
        $request_data['send_notification'] = true;
        $response = $this->put(the_tenant_route('events.update', [$event]), $request_data);

        $response->assertSessionHasNoErrors();
        $this->assertDatabaseHas('events', ['title' => $request_data['title']]);
        Notification::assertSentTo(auth()->user(), EventUpdated::class);
    }

    public function test_update_single_doesnt_change_children(): void
    {
        self::markTestIncomplete('WIP');
    }

    public function test_update_all_changes_childrens(): void
    {
        self::markTestIncomplete('WIP');
    }

    public function test_update_following_changes_children(): void
    {
        self::markTestIncomplete('WIP');
    }

    public function test_bulk_update_updates_multiple_events(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $events = Event::factory()->count(3)->create();
        $type = EventType::first();
        $ensemble = Ensemble::factory()->create(['name' => 'Bulk Updated Ensemble']);

        $data = [
            'event_ids' => $events->pluck('id')->toArray(),
            'event_type_id' => $type->id,
            'ensemble_ids' => [$ensemble->id],
        ];

        $this->post(the_tenant_route('events.bulk-update'), $data)
            ->assertRedirect(the_tenant_route('events.index'))
            ->assertSessionHas('status', '3 events updated. ');

        foreach ($events as $event) {
            $this->assertDatabaseHas('events', [
                'id' => $event->id,
                'type_id' => $type->id,
            ]);

            $this->assertDatabaseHas('ensemble_event', [
                'event_id' => $event->id,
                'ensemble_id' => $ensemble->id,
            ]);
        }
    }

    public function test_bulk_update_locks_started_event_before_changing_ensembles(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $originalEnsemble = Ensemble::factory()->create();
        $newEnsemble = Ensemble::factory()->create();
        $originalMember = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
        $newMember = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
        Enrolment::factory()->create(['membership_id' => $originalMember->id, 'ensemble_id' => $originalEnsemble->id]);
        Enrolment::factory()->create(['membership_id' => $newMember->id, 'ensemble_id' => $newEnsemble->id]);
        $event = Event::factory()->create([
            'start_date' => tz_from_utc_to_tenant(now()->subDay())->toDateTimeString(),
        ]);
        $event->ensembles()->attach($originalEnsemble);

        $this->post(the_tenant_route('events.bulk-update'), [
            'event_ids' => [$event->id],
            'ensemble_ids' => [$newEnsemble->id],
        ])->assertRedirect(the_tenant_route('events.index'));

        $this->assertDatabaseHas('attendances', [
            'event_id' => $event->id,
            'membership_id' => $originalMember->id,
            'response' => 'unknown',
        ]);
        $this->assertDatabaseMissing('attendances', [
            'event_id' => $event->id,
            'membership_id' => $newMember->id,
        ]);
        expect($event->fresh()->invitations_locked_at)->not->toBeNull();
    }

    public function test_bulk_update_reconciles_unknown_invitations_for_a_future_event(): void
    {
        $this->actingAs($this->createUserWithRole('Events Team'));

        $originalEnsemble = Ensemble::factory()->create();
        $newEnsemble = Ensemble::factory()->create();
        $originalMember = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
        $newMember = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, '2025-01-01']]);
        Enrolment::factory()->create(['membership_id' => $originalMember->id, 'ensemble_id' => $originalEnsemble->id]);
        Enrolment::factory()->create(['membership_id' => $newMember->id, 'ensemble_id' => $newEnsemble->id]);
        $event = Event::factory()->create([
            'start_date' => tz_from_utc_to_tenant(now()->addDay())->toDateTimeString(),
        ]);
        $event->ensembles()->attach($originalEnsemble);
        $event->reconcileAttendanceInvitations();

        $this->post(the_tenant_route('events.bulk-update'), [
            'event_ids' => [$event->id],
            'ensemble_ids' => [$newEnsemble->id],
        ])->assertRedirect(the_tenant_route('events.index'));

        $this->assertDatabaseMissing('attendances', [
            'event_id' => $event->id,
            'membership_id' => $originalMember->id,
            'response' => 'unknown',
        ]);
        $this->assertDatabaseHas('attendances', [
            'event_id' => $event->id,
            'membership_id' => $newMember->id,
            'response' => 'unknown',
        ]);
        expect($event->fresh()->invitations_locked_at)->toBeNull();
    }

    public function test_bulk_update_is_forbidden_for_unauthorized_users(): void
    {
        $this->actingAs($this->createUserWithRole('User'));

        $events = Event::factory()->count(3)->create();

        $data = [
            'event_ids' => $events->pluck('id')->toArray(),
            'event_type_id' => EventType::first()->id,
        ];

        $this->post(the_tenant_route('events.bulk-update'), $data)
            ->assertForbidden();
    }

    public function test_store_creates_month_end_monthly_occurrences(): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Events Team'));
        $dateFormat = 'Y-m-d H:i:s';
        $requestData = [
            'title' => 'Month-end rehearsal',
            'call_time' => '2026-01-31 10:00:00',
            'start_date' => '2026-01-31 11:00:00',
            'end_date' => '2026-01-31 13:00:00',
            'location_name' => 'Main hall',
            'location_address' => '100 Main Street',
            'type_id' => EventType::where('title', 'Rehearsal')->value('id'),
            'is_repeating' => true,
            'repeat_frequency_unit' => 'months',
            'repeat_until' => '2026-03-31 10:00:00',
        ];

        $this->post(the_tenant_route('events.store'), $requestData)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('events', 3);

        collect(['2026-02-28 10:00:00', '2026-03-31 10:00:00'])
            ->map(fn(string $callTime): string => tz_from_tenant_to_utc($callTime)->format($dateFormat))
            ->each(function (string $callTime): void {
                $this->assertDatabaseHas('events', [
                    'title' => 'Month-end rehearsal',
                    'call_time' => $callTime,
                ]);
            });
    }

    public static function eventProvider(): array
    {
        return [
            'randomised' => [
                function () {
                    $faker = Factory::create();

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
