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

        $this->get(the_tenant_route('songs.edit', [$song]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Songs/Edit')
                ->has('song')
                ->has('categories')
                ->has('statuses')
                ->has('pitches')
                ->has('ensembles')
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

    public function test_index_with_an_empty_audition_filter_includes_all_song_types(): void
    {
        $this->actingAs($this->createUserWithRole('Music Team'));

        Song::factory()->create(['title' => 'Audition Song', 'show_for_prospects' => true]);
        Song::factory()->create(['title' => 'Non-Audition Song', 'show_for_prospects' => false]);

        $this->get(the_tenant_route('songs.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 2)
            );

        $this->get(the_tenant_route('songs.index') . '?filter%5Bshow_for_prospects%5D%5B%5D=')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 2)
                ->where('songs.data.0.title', 'Audition Song')
                ->where('songs.data.1.title', 'Non-Audition Song')
            );
    }

    public function test_empty_audition_filter_does_not_expose_non_audition_songs_to_prospects(): void
    {
        $user = $this->createUserWithRole('User');
        $user->membership->statuses()->delete();
        $user->membership->statuses()->create(['status' => SingerStatus::PROSPECTS->value]);
        $user->unsetRelation('membership')->load('membership.status');

        $this->assertSame(SingerStatus::PROSPECTS, $user->membership->status->status);

        Song::factory()->create(['title' => 'Audition Song', 'show_for_prospects' => true]);
        Song::factory()->create(['title' => 'Non-Audition Song', 'show_for_prospects' => false]);

        $this->actingAs($user)
            ->get(the_tenant_route('songs.index') . '?filter%5Bshow_for_prospects%5D%5B%5D=')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('songs.data', 1)
                ->where('songs.data.0.title', 'Audition Song')
            );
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
