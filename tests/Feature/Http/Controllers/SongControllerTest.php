<?php

namespace Tests\Feature\Http\Controllers;

use App\Enums\SingerStatus;
use App\Features\ForumFeature;
use App\Models\Ensemble;
use App\Models\ForumCategory;
use App\Models\ForumTopic;
use App\Models\Role;
use App\Models\Membership;
use App\Models\Song;
use App\Models\SongCategory;
use App\Models\SongStatus;
use App\Models\User;
use App\Models\VoicePart;
use App\Notifications\SongUpdated;
use App\Notifications\SongUploaded;
use Faker\Factory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * @see \App\Http\Controllers\SongController
 */
class SongControllerTest extends TestCase
{
    use RefreshDatabase, WithFaker;

    public function test_create_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        $this->get(the_tenant_route('songs.create'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Create')
                ->has('categories')
                ->has('statuses')
                ->has('pitches')
                ->has('ensembles')
                ->has('singerStatuses')
                ->has('roles')
                ->has('voiceParts')
            );
    }

    public function test_destroy_redirects_to_index(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        $song = Song::factory()->create();

        $this->delete(the_tenant_route('songs.destroy', [$song]))
            ->assertRedirect(the_tenant_route('songs.index'));

        $this->assertSoftDeleted($song);
    }

    public function test_edit_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        $song = Song::factory()->create();
        $song->syncMemberTargets([
            'member_singer_statuses' => [SingerStatus::PROSPECTS->value],
        ]);

        $this->get(the_tenant_route('songs.edit', [$song]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Edit')
                ->has('song')
                ->has('categories')
                ->has('statuses')
                ->has('pitches')
                ->has('ensembles')
                ->has('singerStatuses')
                ->where('song.member_singer_statuses.0.memberable_id', SingerStatus::PROSPECTS->value)
                ->has('roles')
                ->has('voiceParts')
            );
    }

    public function test_index_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        $this->get(the_tenant_route('songs.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Index')
                ->has('songs')
                ->has('statuses')
                ->has('defaultStatuses')
                ->has('categories')
                ->has('userEnsemblesCount')
                ->has('ensembles')
            );
    }

    public function test_index_lists_both_audition_settings_without_an_audition_filter(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        Song::factory()->create(['title' => 'Audition Song', 'show_for_prospects' => true]);
        Song::factory()->create(['title' => 'Non-Audition Song', 'show_for_prospects' => false]);

        $this->get(the_tenant_route('songs.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 2)
                ->missing('showForProspectsDefault')
            );
    }

    public function test_legacy_audition_setting_still_limits_prospect_song_lists(): void
    {
        $user = $this->createUserWithRole('User');
        $user->membership->statuses()->delete();
        $user->membership->statuses()->create(['status' => SingerStatus::PROSPECTS->value]);
        $user->unsetRelation('membership')->load('membership.status');

        $this->assertSame(SingerStatus::PROSPECTS, $user->membership->status->status);

        Song::factory()->create(['title' => 'Audition Song', 'show_for_prospects' => true]);
        Song::factory()->create(['title' => 'Non-Audition Song', 'show_for_prospects' => false]);

        $this->actingAs($user)
            ->get(the_tenant_route('songs.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 1)
                ->where('songs.data.0.title', 'Audition Song')
            );
    }

    public function test_status_targeted_song_is_visible_to_matching_prospects(): void
    {
        $prospect = $this->createUserWithRole('User');
        $prospect->membership->statuses()->delete();
        $prospect->membership->statuses()->create(['status' => SingerStatus::PROSPECTS->value]);
        $prospect->unsetRelation('membership')->load('membership.status');
        $targetedSong = Song::factory()->create([
            'title' => 'Prospect Song',
            'show_for_prospects' => false,
        ]);
        $targetedSong->syncMemberTargets([
            'member_singer_statuses' => [SingerStatus::PROSPECTS->value],
        ]);
        $untargetedSong = Song::factory()->create([
            'title' => 'Members Only Song',
            'show_for_prospects' => false,
        ]);

        $this->actingAs($prospect)
            ->get(the_tenant_route('songs.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('songs.data', fn ($songs): bool => collect($songs)->pluck('id')->contains($targetedSong->id)
                    && !collect($songs)->pluck('id')->contains($untargetedSong->id))
            );

        $this->get(the_tenant_route('songs.show', [$targetedSong]))->assertOk();
        $this->get(the_tenant_route('songs.show', [$untargetedSong]))->assertForbidden();
    }

    public function test_show_returns_an_ok_response(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        $song = Song::factory()->create();

        $this->get(the_tenant_route('songs.show', [$song]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Show')
                ->has('song')
                ->has('song.ensembles')
                ->has('attachment_types')
                ->has('status_count')
                ->has('voice_parts_count')
            );
    }

    public function test_show_includes_discussions_attached_to_the_song(): void
    {
        ForumFeature::setTenantEnabled(tenant(), true);

        $user = $this->createUserWithRole('Music Team');
        $song = Song::factory()->create();
        $category = ForumCategory::factory()->create();
        $topic = ForumTopic::factory()->create([
            'forum_category_id' => $category->id,
            'membership_id' => $user->membership->id,
        ]);
        $topic->attachable()->associate($song);
        $topic->save();

        $otherSong = Song::factory()->create();
        $unrelatedTopic = ForumTopic::factory()->create([
            'forum_category_id' => $category->id,
            'membership_id' => $user->membership->id,
        ]);
        $unrelatedTopic->attachable()->associate($otherSong);
        $unrelatedTopic->save();

        $this->actingAs($user)
            ->get(the_tenant_route('songs.show', [$song]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Show')
                ->has('discussionTopics', 1)
                ->where('discussionTopics.0.id', $topic->id)
                ->where('topicCategories.0.id', $category->id)
                ->where('topicCategories.0.title', $category->title)
            );
    }

    public function test_show_omits_discussion_data_when_forum_is_disabled(): void
    {
        $user = $this->createUserWithRole('Music Team');
        $song = Song::factory()->create();
        $category = ForumCategory::factory()->create();
        $topic = ForumTopic::factory()->create([
            'forum_category_id' => $category->id,
            'membership_id' => $user->membership->id,
        ]);
        $topic->attachable()->associate($song);
        $topic->save();

        $this->actingAs($user)
            ->get(the_tenant_route('songs.show', [$song]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('forumEnabled', false)
                ->where('discussionTopics', [])
                ->where('topicCategories', [])
                ->where('mentionableSingersByCategory', [])
            );
    }

    public function test_user_can_view_song_in_their_ensemble(): void
    {
        $user = $this->createUserWithRole('User');
        $ensemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $ensemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $song = Song::factory()->create();
        $song->ensembles()->attach($ensemble);

        $this->actingAs($user);

        $this->get(the_tenant_route('songs.show', [$song]))
            ->assertOk();
    }

    public function test_user_cannot_view_song_in_different_ensemble(): void
    {
        $user = $this->createUserWithRole('User');
        $userEnsemble = Ensemble::factory()->create();
        $user->membership->enrolments()->create([
            'ensemble_id' => $userEnsemble->id,
            'voice_part_id' => \App\Models\VoicePart::factory()->create()->id,
        ]);

        $otherEnsemble = Ensemble::factory()->create();
        $song = Song::factory()->create();
        $song->ensembles()->attach($otherEnsemble);

        $this->actingAs($user);

        $this->get(the_tenant_route('songs.show', [$song]))
            ->assertForbidden();
    }

    public function test_music_team_can_view_any_ensemble_song(): void
    {
        $user = $this->createUserWithRole('Music Team');
        $ensemble = Ensemble::factory()->create();
        $song = Song::factory()->create();
        $song->ensembles()->attach($ensemble);

        $this->actingAs($user);

        $this->get(the_tenant_route('songs.show', [$song]))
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

        $songInEnsemble = Song::factory()->create(['title' => 'In Ensemble']);
        $songInEnsemble->ensembles()->attach($ensemble);

        $songNotInEnsemble = Song::factory()->create(['title' => 'Not In Ensemble']);
        $otherEnsemble = Ensemble::factory()->create();
        $songNotInEnsemble->ensembles()->attach($otherEnsemble);

        $songNoEnsemble = Song::factory()->create(['title' => 'No Ensemble']);

        $this->actingAs($user);

        // Test automatic filtering (user only sees what they have access to)
        $this->get(the_tenant_route('songs.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 2)
                ->where('songs.data.0.title', 'In Ensemble')
                ->where('songs.data.1.title', 'No Ensemble')
                ->has('ensembles', 1)
            );

        // Test explicit filter
        $this->get(the_tenant_route('songs.index', ['filter' => ['ensembles.id' => [$ensemble->id]]]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 1)
                ->where('songs.data.0.title', 'In Ensemble')
            );
    }

    public function test_show_returns_the_learning_status_for_the_user(): void
    {
        $song = Song::factory()->create();
        $user = User::factory()
            ->has(Membership::factory()
                ->hasAttached(
                    $song,
                    ['status' => 'assessment-ready']
                ))
            ->create();
        $user->membership->roles()->attach([Role::where('name', 'User')->value('id')]);

        $this->actingAs($user);

        $this->get(the_tenant_route('songs.show', $song))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Show')
                ->where('song.my_learning.status_name', 'Assessment Ready')
            );
    }

    public function test_show_returns_the_learning_summary(): void
    {
        $song = Song::factory()->create();
        User::factory()
            ->count(3)
            ->has(Membership::factory()
                ->hasAttached(
                    $song,
                    ['status' => 'assessment-ready']
                ))
            ->create();

        $this->actingAs($this->createUserWithRole('Music Team'));

        $this->get(the_tenant_route('songs.show', $song))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Show')
                ->where('status_count.assessment_ready', 3)
            );
    }

    public function test_show_includes_member_target_relations_for_the_available_to_summary(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));
        $targetedSinger = $this->createUserWithRole('User');
        $role = Role::create(['name' => 'Section Leader', 'abilities' => []]);
        $voicePart = VoicePart::factory()->create(['title' => 'Alto']);
        $song = Song::factory()->create();
        $song->syncMemberTargets([
            'member_singer_ids' => [$targetedSinger->id],
            'member_role_ids' => [$role->id],
            'member_voice_part_ids' => [$voicePart->id],
            'member_singer_statuses' => [SingerStatus::PROSPECTS->value],
        ]);

        $this->get(the_tenant_route('songs.show', [$song]))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Show')
                ->where('song.member_users.0.name', $targetedSinger->name)
                ->where('song.member_roles.0.name', 'Section Leader')
                ->where('song.member_voice_parts.0.title', 'Alto')
                ->where('song.member_singer_statuses.0.memberable_id', SingerStatus::PROSPECTS->value)
            );
    }

    public function test_member_targeting_restricts_song_index_and_show_to_matching_members(): void
    {
        $targetedMember = $this->createUserWithRole('User');
        $untargetedMember = $this->createUserWithRole('User');
        $role = Role::create(['name' => 'Song audience role', 'abilities' => []]);
        $targetedMember->membership->roles()->attach($role);
        $targetedSong = Song::factory()->create(['title' => 'Targeted Song']);
        $targetedSong->syncMemberTargets(['member_role_ids' => [$role->id]]);
        Song::factory()->create(['title' => 'Untargeted Song']);

        $this->actingAs($targetedMember)
            ->get(the_tenant_route('songs.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('songs.data', fn ($songs): bool => collect($songs)->pluck('id')->contains($targetedSong->id))
            );

        $this->actingAs($untargetedMember)
            ->get(the_tenant_route('songs.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('songs.data', fn ($songs): bool => !collect($songs)->pluck('id')->contains($targetedSong->id))
            );

        $this->get(the_tenant_route('songs.show', [$targetedSong]))
            ->assertForbidden();
    }

    #[DataProvider('songProvider')]
    public function test_store_redirects_to_show($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));

        $ensemble = Ensemble::factory()->create();

        $data = $getData();
        $data['ensembles'] = [$ensemble->id];

        $response = $this->post(the_tenant_route('songs.store'), $data)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('songs', [
            'title' => $data['title'],
            'pitch_blown' => $data['pitch_blown'],
            'status_id' => $data['status'],
        ]);

        $song = Song::firstWhere('title', $data['title']);

        $this->assertDatabaseHas('ensemble_song', [
            'song_id' => $song->id,
            'ensemble_id' => $ensemble->id,
        ]);

        $response->assertRedirect(the_tenant_route('songs.show', [$song]));
    }

    public function test_store_persists_song_targets_and_notifies_only_targeted_members(): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));
        $targetedSinger = $this->createUserWithRole('User');
        $untargetedSinger = $this->createUserWithRole('User');
        $targetedProspect = $this->createUserWithRole('User');
        $targetedProspect->membership->statuses()->delete();
        $targetedProspect->membership->statuses()->create(['status' => SingerStatus::PROSPECTS->value]);
        $role = Role::create(['name' => 'Song audience role', 'abilities' => []]);
        $voicePart = VoicePart::factory()->create(['title' => 'Alto']);
        $ensemble = Ensemble::factory()->create();
        $targetedSinger->membership->roles()->attach($role);
        $targetedSinger->membership->enrolments()->create([
            'ensemble_id' => $ensemble->id,
            'voice_part_id' => $voicePart->id,
        ]);
        $data = [
            'title' => 'Targeted Song',
            'description' => 'Available to the selected audience.',
            'categories' => [SongCategory::where('title', 'General')->value('id')],
            'ensembles' => [],
            'status' => SongStatus::where('title', 'Active')->value('id'),
            'pitch_blown' => 0,
            'member_singer_ids' => [$targetedSinger->id],
            'member_role_ids' => [$role->id],
            'member_voice_part_ids' => [$voicePart->id],
            'member_singer_statuses' => [SingerStatus::PROSPECTS->value],
        ];

        $response = $this->post(the_tenant_route('songs.store'), $data);
        $song = Song::firstWhere('title', 'Targeted Song');

        $response->assertRedirect(the_tenant_route('songs.show', [$song]));
        $this->assertDatabaseHas('song_member_targets', [
            'song_id' => $song->id,
            'memberable_type' => User::class,
            'memberable_id' => (string) $targetedSinger->id,
        ]);
        $this->assertDatabaseHas('song_member_targets', [
            'song_id' => $song->id,
            'memberable_type' => Role::class,
            'memberable_id' => (string) $role->id,
        ]);
        $this->assertDatabaseHas('song_member_targets', [
            'song_id' => $song->id,
            'memberable_type' => VoicePart::class,
            'memberable_id' => (string) $voicePart->id,
        ]);
        $this->assertDatabaseHas('song_member_targets', [
            'song_id' => $song->id,
            'memberable_type' => SingerStatus::class,
            'memberable_id' => SingerStatus::PROSPECTS->value,
        ]);
        Notification::assertSentTo($targetedSinger, SongUploaded::class);
        Notification::assertSentTo($targetedProspect, SongUploaded::class);
        Notification::assertNotSentTo($untargetedSinger, SongUploaded::class);
    }

    public function test_store_accepts_singer_status_targeting(): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));
        $data = [
            'title' => 'Status Targeted Song',
            'categories' => [SongCategory::where('title', 'General')->value('id')],
            'ensembles' => [],
            'status' => SongStatus::where('title', 'Active')->value('id'),
            'pitch_blown' => 0,
            'member_singer_statuses' => [SingerStatus::MEMBERS->value],
        ];

        $this->post(the_tenant_route('songs.store'), $data)
            ->assertSessionHasNoErrors();

        $song = Song::firstWhere('title', 'Status Targeted Song');

        $this->assertDatabaseHas('song_member_targets', [
            'song_id' => $song->id,
            'memberable_type' => SingerStatus::class,
            'memberable_id' => SingerStatus::MEMBERS->value,
        ]);
    }

    public function test_update_preserves_legacy_audition_setting_when_form_omits_it(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));
        $song = Song::factory()->create(['show_for_prospects' => true]);

        $this->put(the_tenant_route('songs.update', [$song]), [
            'title' => 'Updated Legacy Audition Song',
            'categories' => [SongCategory::where('title', 'General')->value('id')],
            'status' => SongStatus::where('title', 'Active')->value('id'),
            'pitch_blown' => 0,
        ])->assertRedirect(the_tenant_route('songs.show', [$song]));

        $this->assertDatabaseHas('songs', [
            'id' => $song->id,
            'show_for_prospects' => true,
        ]);
    }

    public function test_update_persists_singer_status_targeting(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));
        $song = Song::factory()->create();

        $this->put(the_tenant_route('songs.update', [$song]), [
            'title' => 'Updated Status Targeted Song',
            'categories' => [SongCategory::where('title', 'General')->value('id')],
            'status' => SongStatus::where('title', 'Active')->value('id'),
            'pitch_blown' => 0,
            'member_singer_statuses' => [SingerStatus::PROSPECTS->value],
        ])->assertRedirect(the_tenant_route('songs.show', [$song]));

        $this->assertDatabaseHas('song_member_targets', [
            'song_id' => $song->id,
            'memberable_type' => SingerStatus::class,
            'memberable_id' => SingerStatus::PROSPECTS->value,
        ]);
    }

    #[DataProvider('songProvider')]
    public function test_store_sends_notification($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));

        $data = $getData();
        $data['notification_message'] = 'This created-song note should be ignored.';
        $this->post(the_tenant_route('songs.store'), $data)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('songs', ['title' => $data['title']]);

        Notification::assertSentTo(auth()->user(), SongUploaded::class, fn (SongUploaded $notification): bool =>
            !str_contains($notification->toMail(auth()->user())->render(), 'This created-song note should be ignored.')
        );
    }

    #[DataProvider('songProvider')]
    public function test_store_does_not_send_notification_when_disabled(\Closure $getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));

        $data = $getData();
        $data['send_notification'] = false;
        $this->post(the_tenant_route('songs.store'), $data)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('songs', [
            'title' => $data['title'],
            'status_id' => $data['status'],
        ]);
        Notification::assertNothingSent();
    }

    #[DataProvider('songProvider')]
    public function test_update_redirects_to_show($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));

        $song = Song::factory()->create();
        $ensemble = Ensemble::factory()->create();

        $data = $getData();
        $data['ensembles'] = [$ensemble->id];

        $response = $this->put(the_tenant_route('songs.update', [$song]), $data)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('songs', [
            'title' => $data['title'],
            'pitch_blown' => $data['pitch_blown'],
            'status_id' => $data['status'],
        ]);

        $this->assertDatabaseHas('ensemble_song', [
            'song_id' => $song->id,
            'ensemble_id' => $ensemble->id,
        ]);

        $response->assertRedirect(the_tenant_route('songs.show', [$song]));
        Notification::assertNothingSent();
    }

    #[DataProvider('songProvider')]
    public function test_update_sends_notification($getData): void
    {
        Notification::fake();
        $this->actingAs($this->createUserWithRole('Music Team'));

        $song = Song::factory()->create();

        $data = $getData();
        $data['send_notification'] = true;
        $this->put(the_tenant_route('songs.update', [$song]), $data)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('songs', ['title' => $data['title']]);
        Notification::assertSentTo(auth()->user(), SongUpdated::class);
    }

    public function test_bulk_update_updates_multiple_songs(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        $songs = Song::factory()->count(3)->create();
        $status = SongStatus::first();
        $category = SongCategory::first();
        $ensemble = Ensemble::factory()->create(['name' => 'Bulk Updated Ensemble']);

        $data = [
            'song_ids' => $songs->pluck('id')->toArray(),
            'status_id' => $status->id,
            'category_ids' => [$category->id],
            'ensemble_ids' => [$ensemble->id],
        ];

        $this->post(the_tenant_route('songs.bulk-update'), $data)
            ->assertRedirect(the_tenant_route('songs.index'))
            ->assertSessionHas('status', '3 songs updated. ');

        foreach ($songs as $song) {
            $this->assertDatabaseHas('songs', [
                'id' => $song->id,
                'status_id' => $status->id,
            ]);

            $this->assertDatabaseHas('songs_song_categories', [
                'song_id' => $song->id,
                'category_id' => $category->id,
            ]);

            $this->assertDatabaseHas('ensemble_song', [
                'song_id' => $song->id,
                'ensemble_id' => $ensemble->id,
            ]);
        }
    }

    public function test_bulk_update_is_forbidden_for_unauthorized_users(): void
    {
        $this->actingAs($this->createUserWithRole('User'));

        $songs = Song::factory()->count(3)->create();

        $data = [
            'song_ids' => $songs->pluck('id')->toArray(),
            'status_id' => SongStatus::first()->id,
        ];

        $this->post(the_tenant_route('songs.bulk-update'), $data)
            ->assertForbidden();
    }

    public static function songProvider(): array
    {
        return [
            [
                function () {
                    $faker = Factory::create();

                    return [
                        'title' => $faker->sentence(6, true),
                        'pitch_blown' => $faker->numberBetween(0, count(Song::getAllPitches())),
                        'status' => SongStatus::where('title', 'Active')->value('id'),
                        'categories' => [SongCategory::where('title', 'General')->value('id')],
                    ];
                },
            ],
        ];
    }
}
