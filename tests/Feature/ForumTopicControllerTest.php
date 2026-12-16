<?php

use App\Enums\SingerStatus;
use App\Features\ForumFeature;
use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\ForumCategory;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use App\Models\Membership;
use App\Models\Role;
use App\Models\Song;
use App\Models\SongStatus;
use App\Models\Tenant;
use App\Models\User;
use App\Models\VoicePart;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    ForumFeature::setTenantEnabled(tenant(), true);
});

function createForumTopicMember(array $abilities = []): Membership
{
    $role = Role::create([
        'name' => 'Forum topic role ' . fake()->unique()->word(),
        'abilities' => $abilities,
    ]);
    $membership = Membership::factory()->create();
    $membership->roles()->attach($role);

    return $membership;
}

function createForumTopic(ForumCategory $category, Membership $author, array $attributes = []): ForumTopic
{
    return ForumTopic::create(array_merge([
        'forum_category_id' => $category->id,
        'membership_id' => $author->id,
        'title' => 'Rehearsal plans',
        'body' => 'Let us plan the next rehearsal.',
    ], $attributes));
}

test('channel pages include overview details and only active members with access', function () {
    $member = createForumTopicMember();
    $otherMember = createForumTopicMember();
    $inactiveMember = createForumTopicMember();
    $moderator = createForumTopicMember();
    $targetRole = Role::create(['name' => 'Channel singer', 'abilities' => []]);
    $voicePart = VoicePart::factory()->create(['title' => 'Alto', 'colour' => 'blue']);
    $channelEnsemble = Ensemble::factory()->create(['name' => 'Sopranos']);
    $otherEnsemble = Ensemble::factory()->create(['name' => 'Tenors']);
    $category = ForumCategory::create([
        'title' => 'Announcements',
        'is_choir_wide' => false,
    ]);
    $category->ensembles()->attach($channelEnsemble);
    $topic = createForumTopic($category, $member);

    $member->enrolments()->create([
        'ensemble_id' => $channelEnsemble->id,
        'voice_part_id' => $voicePart->id,
    ]);
    $otherMember->enrolments()->create([
        'ensemble_id' => $otherEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $inactiveMember->enrolments()->create([
        'ensemble_id' => $channelEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $inactiveMember->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);
    $member->roles()->attach($targetRole);
    $category->syncAudience([
        'member_singer_ids' => [$member->user_id],
        'member_role_ids' => [$targetRole->id],
        'member_voice_part_ids' => [$voicePart->id],
        'moderator_ids' => [$moderator->user_id],
    ]);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('category.is_choir_wide', false)
            ->where('category.ensembles.0.name', 'Sopranos')
            ->where('category.available_to_all', false)
            ->where('category.audience_tags.0.type', 'ensemble')
            ->where('category.audience_tags.0.name', 'Sopranos')
            ->where('category.audience_tags.1.type', 'singer')
            ->where('category.audience_tags.1.name', $member->user->name)
            ->where('category.audience_tags.2.type', 'role')
            ->where('category.audience_tags.2.name', 'Channel singer')
            ->where('category.audience_tags.3.type', 'voice_part')
            ->where('category.audience_tags.3.name', 'Alto')
            ->where('category.audience_tags.3.colour', 'blue')
            ->has('category.members', 2)
            ->where('category.members.0.id', $moderator->id)
            ->where('category.members.0.is_moderator', true)
            ->where('category.members.1.id', $member->id)
            ->where('category.members.1.roles.1.name', 'Channel singer')
            ->where('category.members.1.voice_parts.0.title', 'Alto')
        );

    $this->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('category.is_choir_wide', false)
            ->where('category.ensembles.0.name', 'Sopranos')
            ->where('category.available_to_all', false)
            ->where('category.audience_tags.0.type', 'ensemble')
            ->where('category.audience_tags.0.name', 'Sopranos')
            ->has('category.members', 2)
            ->where('category.members.0.id', $moderator->id)
            ->where('category.members.1.id', $member->id)
            ->where('canManageCategories', false)
        );
});

test('unassigned channels show all active members in the sidebar', function () {
    $member = createForumTopicMember();
    $otherMember = createForumTopicMember();
    $inactiveMember = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $inactiveMember->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('category.available_to_all', true)
            ->where('category.audience_tags', [])
            ->where('category.members', fn($members): bool => collect($members)->pluck('id')->sort()->values()->all()
                === Membership::query()->active()->orderBy('id')->pluck('id')->all()
                && collect($members)->pluck('id')->contains($member->id)
                && collect($members)->pluck('id')->contains($otherMember->id)
                && ! collect($members)->pluck('id')->contains($inactiveMember->id))
        );
});

test('super admins can manage channels from the threads index', function () {
    $superAdminEmail = 'super-admin@example.test';
    config(['app.super_admin_email' => $superAdminEmail]);
    $membership = createForumTopicMember();
    $membership->user->update(['email' => $superAdminEmail]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('canManageCategories', true)
        );
});

test('topic listings include the body and latest reply activity', function () {
    $author = createForumTopicMember();
    $replyAuthor = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $topic = createForumTopic($category, $author);
    $olderReplyCreatedAt = now()->subDay();
    $latestReplyCreatedAt = now();

    ForumReply::factory()->create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $author->id,
        'created_at' => $olderReplyCreatedAt,
        'updated_at' => $olderReplyCreatedAt,
    ]);
    $latestReply = ForumReply::factory()->create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $replyAuthor->id,
        'created_at' => $latestReplyCreatedAt,
        'updated_at' => $latestReplyCreatedAt,
    ]);

    $this->actingAs($author->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('topics.0.body_html', $topic->body_html)
            ->where('topics.0.author_membership_id', $author->id)
            ->where('canManageCategories', false)
            ->where('topicCategories.0.topics_count', 1)
            ->where('topics.0.latest_reply.author_name', $replyAuthor->user->name)
            ->where('topics.0.latest_reply.author_membership_id', $replyAuthor->id)
            ->where('topics.0.latest_reply.author_avatar_url', $replyAuthor->user->avatar_url)
            ->where('topics.0.latest_reply.created_at', $latestReply->created_at->toIso8601String())
        );

    $this->actingAs($author->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('topics.0.body_html', $topic->body_html)
            ->where('topics.0.author_membership_id', $author->id)
            ->where('topicCategories.0.topics_count', 1)
            ->where('topics.0.latest_reply.author_name', $replyAuthor->user->name)
            ->where('topics.0.latest_reply.author_membership_id', $replyAuthor->id)
            ->where('topics.0.latest_reply.author_avatar_url', $replyAuthor->user->avatar_url)
            ->where('topics.0.latest_reply.created_at', $latestReply->created_at->toIso8601String())
        );
});

test('topic listings include event start dates with attachment data', function () {
    $author = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $event = Event::factory()->create([
        'title' => 'Winter Concert',
        'start_date' => '2026-10-28 19:30:00',
    ]);
    $topic = createForumTopic($category, $author);
    $topic->attachable()->associate($event);
    $topic->save();

    $this->actingAs($author->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topics.0.attachable.start_date', $event->start_date->toIso8601String())
        );
});

test('channel managers can manage channels from the channel page', function () {
    $manager = createForumTopicMember(['forum_categories_manage']);
    $category = ForumCategory::factory()->create([
        'title' => 'Announcements',
        'description' => 'News and announcements for members.',
    ]);
    $topic = createForumTopic($category, $manager);

    $this->actingAs($manager->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('category.id', $category->id)
            ->where('category.description', 'News and announcements for members.')
            ->where('canManageCategories', true)
        );

    $this->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('canManageCategories', true)
        );
});

test('topic query scopes search titles and bodies and order by pinned activity', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $otherCategory = ForumCategory::factory()->create();
    $pinnedTopic = createForumTopic($category, $membership, ['title' => 'Needle pinned', 'is_pinned' => true]);
    $pinnedTopic->created_at = now()->subDays(10);
    $pinnedTopic->save();
    $activeTopic = createForumTopic($category, $membership, [
        'title' => 'Recent discussion',
        'body' => 'Needle in the reply thread.',
    ]);
    $activeTopic->created_at = now()->subDays(4);
    $activeTopic->save();
    $latestReply = ForumReply::factory()->create([
        'forum_topic_id' => $activeTopic->id,
        'membership_id' => $membership->id,
    ]);
    $latestReply->created_at = now()->subDay();
    $latestReply->save();
    $createdTopic = createForumTopic($category, $membership, ['title' => 'Needle created']);
    $createdTopic->created_at = now()->subDays(2);
    $createdTopic->save();
    createForumTopic($otherCategory, $membership, ['body' => 'Needle in a hidden category.']);
    createForumTopic($category, $membership, ['title' => 'Unmatched topic']);

    $matchingTopicIds = ForumTopic::query()
        ->where('forum_category_id', $category->id)
        ->search('Needle')
        ->orderedForListing('activity', 'desc')
        ->get()
        ->modelKeys();

    expect($matchingTopicIds)->toBe([$pinnedTopic->id, $activeTopic->id, $createdTopic->id]);
});

test('opening threads marks them read and later replies make them unread', function () {
    $membership = createForumTopicMember();
    $replyAuthor = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $topic = createForumTopic($category, $membership, ['title' => 'New activity']);
    $otherTopic = createForumTopic($category, $membership, ['title' => 'Already read']);
    $topic->created_at = now();
    $topic->save();
    $otherTopic->created_at = now()->subMinute();
    $otherTopic->save();
    $lastReadReply = ForumReply::factory()->create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $replyAuthor->id,
    ]);
    ForumReply::factory()->create([
        'forum_topic_id' => $otherTopic->id,
        'membership_id' => $replyAuthor->id,
    ]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topics.0.is_unread', true)
            ->where('topics.1.is_unread', true)
        );

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk();
    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $otherTopic]))
        ->assertOk();

    $this->assertDatabaseHas('forum_topic_reads', [
        'forum_topic_id' => $topic->id,
        'membership_id' => $membership->id,
        'last_read_reply_id' => $lastReadReply->id,
    ]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topics.0.is_unread', false)
            ->where('topics.1.is_unread', false)
        );

    ForumReply::factory()->create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $replyAuthor->id,
    ]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.index') . '?filter=unread')
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->has('topics', 1)
            ->where('topics.0.id', $topic->id)
            ->where('topics.0.is_unread', true)
            ->where('filter', 'unread')
        );
});

test('active members create accessible topics and safely rendered replies', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.topics.store', ['forum_category' => $category]), [
            'title' => 'Rehearsal plans',
            'body' => "Welcome **choir**.\n\n<script>alert(1)</script>\n\n[unsafe](javascript:alert(1))",
        ])
        ->assertRedirect();

    $topic = ForumTopic::query()->where('title', 'Rehearsal plans')->firstOrFail();

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->has('topics', 1)
        );

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => "A reply with *emphasis*.\n\n<script>alert(2)</script>",
        ])
        ->assertRedirect();

    $reply = ForumReply::query()->where('forum_topic_id', $topic->id)->firstOrFail();

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.body_html', $topic->body_html)
            ->where('topic.author_membership_id', $membership->id)
            ->has('replies', 1)
            ->where('replies.0.body_html', $reply->body_html)
            ->where('replies.0.author_membership_id', $membership->id)
        );

    expect($topic->body_html)
        ->toContain('<strong>choir</strong>')
        ->not->toContain('<script>')
        ->not->toContain('javascript:');

    expect($reply->body_html)
        ->toContain('<em>emphasis</em>')
        ->not->toContain('<script>');
});

test('members can attach a song to a topic they create', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $song = Song::factory()->create(['title' => 'Autumn Leaves']);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.topics.store', ['forum_category' => $category]), [
            'title' => 'Song discussion',
            'body' => 'Let us discuss this song.',
            'attachable_type' => 'song',
            'attachable_id' => $song->id,
        ])
        ->assertRedirect();

    $topic = ForumTopic::query()->where('title', 'Song discussion')->firstOrFail();

    $this->assertDatabaseHas('forum_topics', [
        'id' => $topic->id,
        'attachable_type' => Song::class,
        'attachable_id' => $song->id,
    ]);
});

test('members cannot attach a song from another tenant to a topic', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $currentTenant = tenant();
    $otherTenant = Tenant::factory()->create(['id' => 'other-attachable-tenant']);

    tenancy()->initialize($otherTenant);
    $otherTenantSong = Song::factory()->create(['title' => 'Private song']);
    tenancy()->initialize($currentTenant);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.topics.store', ['forum_category' => $category]), [
            'title' => 'Invalid attachment',
            'body' => 'This song belongs to another tenant.',
            'attachable_type' => 'song',
            'attachable_id' => $otherTenantSong->id,
        ])
        ->assertSessionHasErrors('attachable_id');

    $this->assertDatabaseMissing('forum_topics', ['title' => 'Invalid attachment']);
});

test('members cannot attach unsupported item types to topics', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.topics.store', ['forum_category' => $category]), [
            'title' => 'Unsupported attachment',
            'body' => 'Only songs and events can be attached.',
            'attachable_type' => 'user',
            'attachable_id' => $membership->user_id,
        ])
        ->assertSessionHasErrors('attachable_type');

    $this->assertDatabaseMissing('forum_topics', ['title' => 'Unsupported attachment']);
});

test('requires both attachment fields when one is provided', function (array $attachment, string $errorField) {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.topics.store', ['forum_category' => $category]), [
            'title' => 'Incomplete attachment',
            'body' => 'The song or event reference must be complete.',
            ...$attachment,
        ])
        ->assertSessionHasErrors($errorField);

    $this->assertDatabaseMissing('forum_topics', ['title' => 'Incomplete attachment']);
})->with([
    'type without ID' => [['attachable_type' => 'song'], 'attachable_id'],
    'ID without type' => [['attachable_id' => 1], 'attachable_type'],
]);

test('members can replace or clear an attached item when editing a topic', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $song = Song::factory()->create(['title' => 'Autumn Leaves']);
    $event = Event::factory()->create(['title' => 'Winter Concert']);
    $topic = createForumTopic($category, $membership);
    $topic->attachable()->associate($song);
    $topic->save();

    $this->actingAs($membership->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
            'title' => $topic->title,
            'body' => $topic->body,
            'attachable_type' => 'event',
            'attachable_id' => $event->id,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('forum_topics', [
        'id' => $topic->id,
        'attachable_type' => Event::class,
        'attachable_id' => $event->id,
    ]);

    $this->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
        'title' => $topic->title,
        'body' => $topic->body,
        'attachable_type' => null,
        'attachable_id' => null,
    ])->assertRedirect();

    $this->assertDatabaseHas('forum_topics', [
        'id' => $topic->id,
        'attachable_type' => null,
        'attachable_id' => null,
    ]);
});

test('topic show and list data include the attached item', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $song = Song::factory()->create(['title' => 'Autumn Leaves']);
    $topic = createForumTopic($category, $membership);
    $topic->attachable()->associate($song);
    $topic->save();
    $attachable = [
        'id' => $song->id,
        'type' => 'song',
        'title' => 'Autumn Leaves',
    ];

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.attachable', $attachable)
        );

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topics.0.attachable', $attachable)
        );
});

test('members can view markdown images in threads and replies without converting image links', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $threadImageUrl = 'https://images.example.test/thread-photo.jpg?size=large';
    $replyImageUrl = 'https://images.example.test/reply-photo.webp';
    $linkedImageUrl = 'https://images.example.test/linked-photo.png';
    $topic = createForumTopic($category, $membership, [
        'body' => '<p>![Thread photo](' . $threadImageUrl . ')</p>'
            . '<p><a href="' . $linkedImageUrl . '">Image link</a></p>'
            . '<p><a href="javascript:alert(1)">unsafe link</a></p>',
    ]);
    ForumReply::create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $membership->id,
        'body' => '<p>![Choir rehearsal photo](' . $replyImageUrl . ')</p>',
    ]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.body_html', fn(string $html): bool => str_contains($html, '<img src="' . $threadImageUrl . '"')
                && str_contains($html, 'alt="Thread photo"')
                && str_contains($html, 'href="' . $linkedImageUrl . '"')
                && !str_contains($html, '<img src="' . $linkedImageUrl . '"')
                && !str_contains($html, 'javascript:'))
            ->where('replies.0.body_html', fn(string $html): bool => str_contains($html, '<img src="' . $replyImageUrl . '"')
                && str_contains($html, 'alt="Choir rehearsal photo"'))
        );
});

test('rich text reply content remains visible after posting', function () {
    $membership = createForumTopicMember();
    $topic = createForumTopic(ForumCategory::factory()->create(), $membership);
    $body = '<p>Reply <strong>text from the rich text editor</strong> <span data-mention-id="42" data-mention-name="Avery Singer">@Avery Singer</span><script>alert(1)</script><a href="javascript:alert(2)">unsafe link</a></p>';

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => $body,
        ])
        ->assertRedirect();

    $reply = ForumReply::query()->where('forum_topic_id', $topic->id)->firstOrFail();

    expect($reply->body)->toBe($body);
    expect($reply->body_html)
        ->toContain('Reply ')
        ->toContain('<strong>text from the rich text editor</strong>')
        ->toContain('data-mention-id="42"')
        ->not->toContain('<script>')
        ->not->toContain('javascript:');

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('replies.0.body_html', fn(string $bodyHtml): bool => str_contains($bodyHtml, 'text from the rich text editor'))
        );
});

test('rich text thread content remains visible after editing', function () {
    $membership = createForumTopicMember();
    $topic = createForumTopic(ForumCategory::factory()->create(), $membership);
    $body = '<p>Updated <em>thread</em> text from the rich text editor</p>';

    $this->actingAs($membership->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
            'title' => 'Updated rehearsal plans',
            'body' => $body,
        ])
        ->assertRedirect();

    expect($topic->refresh()->body)->toBe($body);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.edit', ['forum_topic' => $topic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.body', $body)
        );

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.body_html', fn(string $bodyHtml): bool => str_contains($bodyHtml, 'text from the rich text editor'))
        );
});

test('members cannot create topics in categories they cannot access', function () {
    $membership = createForumTopicMember();
    $ensemble = Ensemble::factory()->create();
    $category = ForumCategory::factory()->create(['is_choir_wide' => false]);
    $category->ensembles()->attach($ensemble);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.topics.store', ['forum_category' => $category]), [
            'title' => 'Restricted discussion',
            'body' => 'This should not be stored.',
        ])
        ->assertForbidden();

    expect(ForumTopic::query()->exists())->toBeFalse();

    $topic = createForumTopic($category, $membership);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertForbidden();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => 'This reply must not be stored.',
        ])
        ->assertForbidden();

    expect($topic->replies()->count())->toBe(0);
});

test('members can reply one level deep but cannot reply to a nested reply', function () {
    $membership = createForumTopicMember();
    $topic = createForumTopic(ForumCategory::factory()->create(), $membership);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => 'First reply',
        ])
        ->assertRedirect();

    $firstReply = ForumReply::query()->firstOrFail();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => 'Nested reply',
            'parent_id' => $firstReply->id,
        ])
        ->assertRedirect();

    $nestedReply = ForumReply::query()->whereNotNull('parent_id')->firstOrFail();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => 'Reply that would exceed the limit',
            'parent_id' => $nestedReply->id,
        ])
        ->assertSessionHasErrors('parent_id');

    $otherTopic = createForumTopic(ForumCategory::factory()->create(), $membership, ['title' => 'Another discussion']);
    $otherTopicReply = ForumReply::create([
        'forum_topic_id' => $otherTopic->id,
        'membership_id' => $membership->id,
        'body' => 'A reply in a different topic.',
    ]);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => 'Cross-topic reply',
            'parent_id' => $otherTopicReply->id,
        ])
        ->assertSessionHasErrors('parent_id');

    expect(ForumReply::query()->count())->toBe(3);
});

test('authors edit their replies while channel moderators can manage topics and moderate replies', function () {
    $author = createForumTopicMember();
    $otherMember = createForumTopicMember();
    $moderator = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $category->syncAudience([
        'member_singer_ids' => [],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'moderator_ids' => [$moderator->user_id],
    ]);
    $topic = createForumTopic($category, $author);

    $this->actingAs($otherMember->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
            'title' => 'Unauthorized edit',
            'body' => 'Not allowed.',
        ])
        ->assertForbidden();

    $this->actingAs($author->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
            'title' => 'Author edit',
            'body' => 'Updated by the author.',
        ])
        ->assertRedirect();

    expect($topic->fresh()->title)->toBe('Author edit');

    $this->actingAs($author->user)
        ->delete(the_tenant_route('forum.topics.destroy', ['forum_topic' => $topic]))
        ->assertRedirect();

    expect($topic->fresh()->trashed())->toBeTrue();

    $this->actingAs($otherMember->user)
        ->post(the_tenant_route('forum.topics.restoration.store', ['forum_topic' => $topic->id]))
        ->assertForbidden();

    $this->actingAs($moderator->user)
        ->post(the_tenant_route('forum.topics.restoration.store', ['forum_topic' => $topic->id]))
        ->assertRedirect();

    expect($topic->fresh()->trashed())->toBeFalse();

    $this->actingAs($moderator->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
            'title' => 'Moderator edit',
            'body' => 'Updated by a moderator.',
        ])
        ->assertForbidden();

    expect($topic->fresh()->title)->toBe('Author edit');

    $this->actingAs($moderator->user)
        ->delete(the_tenant_route('forum.topics.destroy', ['forum_topic' => $topic]))
        ->assertRedirect();

    expect($topic->fresh()->trashed())->toBeTrue();

    $this->actingAs($moderator->user)
        ->post(the_tenant_route('forum.topics.restoration.store', ['forum_topic' => $topic->id]))
        ->assertRedirect();

    expect($topic->fresh()->trashed())->toBeFalse();

    $reply = ForumReply::create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $author->id,
        'body' => 'Author reply',
    ]);

    $this->actingAs($otherMember->user)
        ->put(the_tenant_route('forum.replies.update', ['forum_reply' => $reply]), [
            'body' => 'Unauthorized reply edit',
        ])
        ->assertForbidden();

    $this->actingAs($author->user)
        ->put(the_tenant_route('forum.replies.update', ['forum_reply' => $reply]), [
            'body' => 'Edited author reply',
        ])
        ->assertRedirect();

    expect($reply->fresh()->body)->toBe('Edited author reply');

    $this->actingAs($moderator->user)
        ->put(the_tenant_route('forum.replies.update', ['forum_reply' => $reply]), [
            'body' => 'Edited by moderator',
        ])
        ->assertForbidden();

    expect($reply->fresh()->body)->toBe('Edited author reply');

    $this->actingAs($author->user)
        ->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $reply]))
        ->assertRedirect();

    expect($reply->fresh()->trashed())->toBeTrue();

    $this->actingAs($otherMember->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('replies.0.body_html', '<p>This reply has been removed.</p>')
        );

    $this->actingAs($moderator->user)
        ->post(the_tenant_route('forum.replies.restoration.store', ['forum_reply' => $reply->id]))
        ->assertRedirect();

    expect($reply->fresh()->trashed())->toBeFalse();

    $this->actingAs($moderator->user)
        ->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $reply]))
        ->assertRedirect();

    expect($reply->fresh()->trashed())->toBeTrue();

    $this->actingAs($moderator->user)
        ->post(the_tenant_route('forum.replies.restoration.store', ['forum_reply' => $reply->id]))
        ->assertRedirect();

    expect($reply->fresh()->trashed())->toBeFalse();
});

test('only moderators lock and pin topics while locked topics remain readable', function () {
    $membership = createForumTopicMember();
    $moderator = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $category->syncAudience([
        'member_singer_ids' => [],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'moderator_ids' => [$moderator->user_id],
    ]);
    $topic = createForumTopic($category, $membership);

    $this->actingAs($membership->user)
        ->put(the_tenant_route('forum.topics.lock.update', ['forum_topic' => $topic]))
        ->assertForbidden();

    $this->actingAs($moderator->user)
        ->put(the_tenant_route('forum.topics.lock.update', ['forum_topic' => $topic]))
        ->assertRedirect();

    expect($topic->fresh()->is_locked)->toBeTrue();

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.replies.store', ['forum_topic' => $topic]), [
            'body' => 'A reply after lock',
        ])
        ->assertSessionHasErrors('topic');

    $this->actingAs($moderator->user)
        ->delete(the_tenant_route('forum.topics.lock.destroy', ['forum_topic' => $topic]))
        ->assertRedirect();

    expect($topic->fresh()->is_locked)->toBeFalse();

    $this->actingAs($moderator->user)
        ->put(the_tenant_route('forum.topics.pin.update', ['forum_topic' => $topic]))
        ->assertRedirect();

    expect($topic->fresh()->is_pinned)->toBeTrue();

    $this->actingAs($moderator->user)
        ->delete(the_tenant_route('forum.topics.pin.destroy', ['forum_topic' => $topic]))
        ->assertRedirect();

    expect($topic->fresh()->is_pinned)->toBeFalse();
});

test('moderators and administrators can delete topics and replies but cannot edit others content', function () {
    $author = createForumTopicMember();
    $moderator = createForumTopicMember();
    $admin = createForumTopicMember();
    $admin->roles()->attach(Role::create(['name' => 'Admin', 'abilities' => []]));
    $superAdmin = createForumTopicMember();
    config(['app.super_admin_email' => $superAdmin->user->email]);
    $category = ForumCategory::factory()->create();
    $category->syncAudience([
        'member_singer_ids' => [$author->user_id],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'moderator_ids' => [$moderator->user_id],
    ]);
    $topic = createForumTopic($category, $author);
    $reply = ForumReply::create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $author->id,
        'body' => 'A reply to moderate.',
    ]);
    $adminTopic = createForumTopic(ForumCategory::factory()->create(), $author);
    $adminReply = ForumReply::create([
        'forum_topic_id' => $adminTopic->id,
        'membership_id' => $author->id,
        'body' => 'A reply for Admin moderation.',
    ]);
    $superAdminTopic = createForumTopic(ForumCategory::factory()->create(), $author);
    $superAdminReply = ForumReply::create([
        'forum_topic_id' => $superAdminTopic->id,
        'membership_id' => $author->id,
        'body' => 'A reply for super-admin moderation.',
    ]);

    $this->actingAs($moderator->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $topic]), [
            'title' => 'Edited by a moderator.',
            'body' => 'This change must be refused.',
        ])
        ->assertForbidden();

    $this->actingAs($moderator->user)
        ->put(the_tenant_route('forum.replies.update', ['forum_reply' => $reply]), [
            'body' => 'Unauthorized moderation.',
        ])
        ->assertForbidden();

    $this->actingAs($admin->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $adminTopic]), [
            'title' => 'Edited by an Admin.',
            'body' => 'This change must be refused.',
        ])
        ->assertForbidden();

    $this->actingAs($admin->user)
        ->put(the_tenant_route('forum.replies.update', ['forum_reply' => $adminReply]), [
            'body' => 'This reply edit must be refused.',
        ])
        ->assertForbidden();

    $this->actingAs($admin->user)
        ->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $adminReply]))
        ->assertRedirect();

    $this->actingAs($admin->user)
        ->delete(the_tenant_route('forum.topics.destroy', ['forum_topic' => $adminTopic]))
        ->assertRedirect();

    $this->actingAs($superAdmin->user)
        ->put(the_tenant_route('forum.topics.update', ['forum_topic' => $superAdminTopic]), [
            'title' => 'Edited by a super admin.',
            'body' => 'This change must be refused.',
        ])
        ->assertForbidden();

    $this->actingAs($superAdmin->user)
        ->put(the_tenant_route('forum.replies.update', ['forum_reply' => $reply]), [
            'body' => 'Super-admin edit.',
        ])
        ->assertForbidden();

    $this->actingAs($superAdmin->user)
        ->delete(the_tenant_route('forum.topics.destroy', ['forum_topic' => $superAdminTopic]))
        ->assertRedirect();

    $this->actingAs($moderator->user)
        ->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $reply]))
        ->assertRedirect();

    $this->actingAs($superAdmin->user)
        ->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $superAdminReply]))
        ->assertRedirect();

    expect($topic->fresh()->title)->toBe('Rehearsal plans')
        ->and($reply->fresh()->body)->toBe('A reply to moderate.')
        ->and($adminTopic->fresh()->title)->toBe('Rehearsal plans')
        ->and($adminTopic->fresh()->trashed())->toBeTrue()
        ->and($adminReply->fresh()->trashed())->toBeTrue()
        ->and($superAdminTopic->fresh()->title)->toBe('Rehearsal plans')
        ->and($superAdminTopic->fresh()->trashed())->toBeTrue()
        ->and($superAdminReply->fresh()->trashed())->toBeTrue();
});

test('channel moderators can moderate discussions only in their assigned channel', function () {
    $localModerator = createForumTopicMember();
    $assignedAuthor = createForumTopicMember();
    $otherAuthor = createForumTopicMember();
    $assignedCategory = ForumCategory::factory()->create(['title' => 'Assigned Channel']);
    $otherCategory = ForumCategory::factory()->create(['title' => 'Other Channel']);

    $assignedCategory->syncAudience([
        'member_singer_ids' => [$assignedAuthor->user_id],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'moderator_ids' => [$localModerator->user_id],
    ]);
    $otherCategory->syncAudience([
        'member_singer_ids' => [$otherAuthor->user_id],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'moderator_ids' => [],
    ]);

    $assignedTopic = createForumTopic($assignedCategory, $assignedAuthor);
    $otherTopic = createForumTopic($otherCategory, $otherAuthor);
    $assignedTopicToDelete = createForumTopic($assignedCategory, $assignedAuthor, ['title' => 'Assigned deletion target']);
    $otherTopicToDelete = createForumTopic($otherCategory, $otherAuthor, ['title' => 'Other deletion target']);
    $assignedReply = ForumReply::create([
        'forum_topic_id' => $assignedTopic->id,
        'membership_id' => $assignedAuthor->id,
        'body' => 'Assigned channel reply',
    ]);
    $otherReply = ForumReply::create([
        'forum_topic_id' => $otherTopic->id,
        'membership_id' => $otherAuthor->id,
        'body' => 'Other channel reply',
    ]);

    $this->actingAs($localModerator->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $assignedTopic]))
        ->assertOk();

    $this->get(the_tenant_route('forum.topics.show', ['forum_topic' => $otherTopic]))
        ->assertForbidden();

    $this->put(the_tenant_route('forum.topics.lock.update', ['forum_topic' => $assignedTopic]))
        ->assertRedirect();
    $this->put(the_tenant_route('forum.topics.lock.update', ['forum_topic' => $otherTopic]))
        ->assertForbidden();

    $this->put(the_tenant_route('forum.replies.update', ['forum_reply' => $assignedReply]), [
        'body' => 'Edited by the local moderator',
    ])->assertForbidden();

    expect($assignedReply->fresh()->body)->toBe('Assigned channel reply');
    $this->put(the_tenant_route('forum.replies.update', ['forum_reply' => $otherReply]), [
        'body' => 'Unauthorized edit',
    ])->assertForbidden();

    $this->delete(the_tenant_route('forum.topics.destroy', ['forum_topic' => $assignedTopicToDelete]))
        ->assertRedirect();
    $this->delete(the_tenant_route('forum.topics.destroy', ['forum_topic' => $otherTopicToDelete]))
        ->assertForbidden();
    $this->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $assignedReply]))
        ->assertRedirect();
    $this->delete(the_tenant_route('forum.replies.destroy', ['forum_reply' => $otherReply]))
        ->assertForbidden();

    expect($assignedTopic->refresh()->is_locked)->toBeTrue()
        ->and($assignedTopicToDelete->fresh()->trashed())->toBeTrue()
        ->and($otherTopicToDelete->fresh()->trashed())->toBeFalse()
        ->and($assignedReply->refresh()->body)->toBe('Assigned channel reply')
        ->and($otherReply->refresh()->body)->toBe('Other channel reply');
});

test('topic routes do not expose content from another tenant', function () {
    $membership = createForumTopicMember();
    $currentTenant = tenant();
    $otherTenant = Tenant::factory()->create(['id' => 'other-forum-tenant']);

    tenancy()->initialize($otherTenant);
    $otherCategory = ForumCategory::factory()->create();
    $otherMembership = Membership::factory()->create();
    $otherTopic = createForumTopic($otherCategory, $otherMembership);
    tenancy()->initialize($currentTenant);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $otherTopic->id]))
        ->assertNotFound();
    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.topics.followed.store', ['forum_topic' => $otherTopic->id]))
        ->assertNotFound();
    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $otherTopic->id,
            'emoji' => '👍',
        ])
        ->assertNotFound();
});

test('inactive members cannot read forum topics', function () {
    $membership = createForumTopicMember();
    $membership->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);
    $topic = createForumTopic(ForumCategory::factory()->create(), $membership);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertForbidden();
});

test('members can add and remove distinct emoji reactions on accessible topics and replies', function () {
    $member = createForumTopicMember();
    $otherMember = createForumTopicMember();
    $topic = createForumTopic(ForumCategory::factory()->create(), $member);
    $reply = ForumReply::create([
        'forum_topic_id' => $topic->id,
        'membership_id' => $member->id,
        'body' => 'A reply to react to.',
    ]);

    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $topic->id,
            'emoji' => 'not-an-emoji',
        ])
        ->assertSessionHasErrors('emoji');

    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'unsupported',
            'target_id' => $topic->id,
            'emoji' => '👍',
        ])
        ->assertSessionHasErrors('target_type');

    $deletedTopic = createForumTopic(ForumCategory::factory()->create(), $member);
    $deletedTopic->delete();

    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $deletedTopic->id,
            'emoji' => '👍',
        ])
        ->assertNotFound();

    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $topic->id,
            'emoji' => '👍',
        ])
        ->assertRedirect();
    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $topic->id,
            'emoji' => '👍',
        ])
        ->assertRedirect();
    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $topic->id,
            'emoji' => '❤️',
        ])
        ->assertRedirect();
    $this->actingAs($otherMember->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $topic->id,
            'emoji' => '👍',
        ])
        ->assertRedirect();
    $this->actingAs($otherMember->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'reply',
            'target_id' => $reply->id,
            'emoji' => '👍',
        ])
        ->assertRedirect();

    $memberReaction = $topic->reactions()
        ->where('membership_id', $member->id)
        ->where('emoji', '👍')
        ->firstOrFail();
    $otherMemberReaction = $topic->reactions()
        ->where('membership_id', $otherMember->id)
        ->where('emoji', '👍')
        ->firstOrFail();

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.reactions.0.emoji', '👍')
            ->where('topic.reactions.0.count', 2)
            ->where('topic.reactions.0.reacted', true)
            ->where('topic.reactions.0.reaction_id', $memberReaction->id)
            ->where('replies.0.reactions.0.emoji', '👍')
            ->where('replies.0.reactions.0.reacted', false)
            ->where('replies.0.reactions.0.reaction_id', null)
        );

    $this->actingAs($member->user)
        ->delete(the_tenant_route('forum.reactions.destroy', ['reaction' => $otherMemberReaction]))
        ->assertNotFound();

    $this->actingAs($member->user)
        ->delete(the_tenant_route('forum.reactions.destroy', ['reaction' => $memberReaction]))
        ->assertRedirect();

    expect($topic->reactions()->where('emoji', '👍')->count())->toBe(1)
        ->and($topic->reactions()->where('emoji', '❤️')->count())->toBe(1);
});

test('members can store every supported forum reaction emoji', function () {
    $member = createForumTopicMember();
    $topic = createForumTopic(ForumCategory::factory()->create(), $member);
    $emojis = ['👍', '❤️', '😂', '🎉', '👀'];

    foreach ($emojis as $emoji) {
        $this->actingAs($member->user)
            ->post(the_tenant_route('forum.reactions.store'), [
                'target_type' => 'topic',
                'target_id' => $topic->id,
                'emoji' => $emoji,
            ])
            ->assertRedirect();
    }

    $storedEmojis = $topic->reactions()->pluck('emoji')->sort()->values()->all();
    sort($emojis);

    expect($storedEmojis)->toEqual($emojis);
});

test('members can follow accessible topics and filter the global feed to accessible follows', function () {
    $member = createForumTopicMember();
    $reactor = createForumTopicMember();
    $ensemble = Ensemble::factory()->create();
    $restrictedCategory = ForumCategory::factory()->create(['is_choir_wide' => false]);
    $restrictedCategory->ensembles()->attach($ensemble);
    $accessibleTopic = createForumTopic(ForumCategory::factory()->create(), $member);
    $accessibleTopic->reactions()->create(['membership_id' => $reactor->id, 'emoji' => '👍']);
    $restrictedTopic = createForumTopic($restrictedCategory, $member);

    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.topics.followed.store', ['forum_topic' => $accessibleTopic]))
        ->assertRedirect();
    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.topics.followed.store', ['forum_topic' => $accessibleTopic]))
        ->assertRedirect();
    $accessibleFollow = $member->forumTopicFollows()
        ->where('forum_topic_id', $accessibleTopic->id)
        ->firstOrFail();
    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.topics.followed.store', ['forum_topic' => $restrictedTopic]))
        ->assertForbidden();
    $this->actingAs($member->user)
        ->post(the_tenant_route('forum.reactions.store'), [
            'target_type' => 'topic',
            'target_id' => $restrictedTopic->id,
            'emoji' => '👍',
        ])
        ->assertForbidden();

    $restrictedFollow = $member->forumTopicFollows()->create(['forum_topic_id' => $restrictedTopic->id]);
    $restrictedReaction = $restrictedTopic->reactions()->create([
        'membership_id' => $member->id,
        'emoji' => '👀',
    ]);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $accessibleTopic]))
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.is_following', true)
            ->where('topic.follow_id', $accessibleFollow->id)
        );

    $this->actingAs($member->user)
        ->delete(the_tenant_route('forum.topics.followed.destroy', [
            'forum_topic' => $accessibleTopic,
            'forum_topic_follow' => $restrictedFollow,
        ]))
        ->assertNotFound();
    $this->actingAs($reactor->user)
        ->delete(the_tenant_route('forum.topics.followed.destroy', [
            'forum_topic' => $accessibleTopic,
            'forum_topic_follow' => $accessibleFollow,
        ]))
        ->assertNotFound();
    $this->actingAs($member->user)
        ->delete(the_tenant_route('forum.reactions.destroy', ['reaction' => $restrictedReaction]))
        ->assertForbidden();

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?view=following')
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('view', 'following')
            ->has('topics', 1)
            ->where('topics.0.id', $accessibleTopic->id)
            ->where('topics.0.author_membership_id', $member->id)
            ->where('topics.0.author_avatar_url', $member->user->avatar_url)
            ->where('topics.0.reactions.0.count', 1)
            ->where('topics.0.reactions.0.reactors.0.name', $reactor->user->name)
            ->where('topics.0.reactions.0.reactors.0.avatar_url', $reactor->user->avatar_url)
        );

    $this->actingAs($member->user)
        ->delete(the_tenant_route('forum.topics.followed.destroy', [
            'forum_topic' => $accessibleTopic,
            'forum_topic_follow' => $accessibleFollow,
        ]))
        ->assertRedirect();

    expect($member->followedForumTopics()->where('forum_topic_id', $accessibleTopic->id)->exists())->toBeFalse();
});

test('latest topics include visible categories, authors, and reaction details', function () {
    $member = createForumTopicMember();
    $reactor = createForumTopicMember();
    $category = ForumCategory::factory()->create([
        'title' => 'Choir news',
        'colour' => 'rose',
        'description' => 'Updates and announcements for the choir.',
    ]);
    $topic = createForumTopic($category, $member, ['title' => 'Summer concert']);
    $topic->reactions()->create(['membership_id' => $reactor->id, 'emoji' => '🎉']);

    $ensemble = Ensemble::factory()->create();
    $restrictedCategory = ForumCategory::factory()->create(['is_choir_wide' => false]);
    $restrictedCategory->ensembles()->attach($ensemble);
    createForumTopic($restrictedCategory, $member, ['title' => 'Private rehearsal']);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->has('topics', 1)
            ->where('topics.0.title', 'Summer concert')
            ->where('topics.0.category_title', 'Choir news')
            ->where('topics.0.category_colour', 'rose')
            ->where('topicCategories.0.colour', 'rose')
            ->where('topicCategories.0.description', 'Updates and announcements for the choir.')
            ->where('topics.0.author_avatar_url', $member->user->avatar_url)
            ->where('topics.0.reactions.0.emoji', '🎉')
            ->where('topics.0.reactions.0.count', 1)
            ->where('topics.0.reactions.0.reactors.0.name', $reactor->user->name)
            ->where('topics.0.reactions.0.reactors.0.avatar_url', $reactor->user->avatar_url)
        );
});

test('latest topics can be searched by title and description', function () {
    $member = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $descriptionMatch = createForumTopic($category, $member, [
        'title' => 'Rehearsal plans',
        'body' => 'Concert details will be shared here.',
    ]);
    $titleMatch = createForumTopic($category, $member, [
        'title' => 'Concert schedule',
        'body' => 'Details for the next gathering.',
    ]);
    createForumTopic($category, $member, [
        'title' => 'Other news',
        'body' => 'No matching terms are in this thread.',
    ]);
    $descriptionMatch->forceFill(['created_at' => now()->subMinute()])->save();
    $titleMatch->forceFill(['created_at' => now()])->save();

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?search=Concert')
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('search', 'Concert')
            ->has('topics', 2)
            ->where('topics.0.id', $titleMatch->id)
            ->where('topics.1.id', $descriptionMatch->id)
        );
});

test('channel topics can be searched by title and description', function () {
    $member = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $matchingTopic = createForumTopic($category, $member, [
        'title' => 'Rehearsal plans',
        'body' => 'Chorus members should bring their folders.',
    ]);
    createForumTopic($category, $member, [
        'title' => 'Other news',
        'body' => 'Nothing to search here.',
    ]);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]) . '?search=Chorus')
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('search', 'Chorus')
            ->has('topics', 1)
            ->where('topics.0.id', $matchingTopic->id)
        );
});

test('latest topics can be filtered by author', function () {
    User::factory()->create();
    $member = createForumTopicMember();
    $author = createForumTopicMember();
    $otherAuthor = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $matchingTopic = createForumTopic($category, $author, ['title' => 'Matching topic']);
    createForumTopic($category, $otherAuthor, ['title' => 'Other topic']);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?author=' . $author->user->id)
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('author', $author->user->id)
            ->where('selectedAuthor.value', $author->user->id)
            ->where('selectedAuthor.name', $author->user->name)
            ->has('topics', 1)
            ->where('topics.0.id', $matchingTopic->id)
        );
});

test('channel topics can be filtered by author', function () {
    User::factory()->create();
    $member = createForumTopicMember();
    $author = createForumTopicMember();
    $otherAuthor = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $matchingTopic = createForumTopic($category, $author, ['title' => 'Matching topic']);
    createForumTopic($category, $otherAuthor, ['title' => 'Other topic']);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.categories.topics.index', ['forum_category' => $category]) . '?author=' . $author->user->id)
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('author', $author->user->id)
            ->where('selectedAuthor.value', $author->user->id)
            ->where('selectedAuthor.name', $author->user->name)
            ->has('topics', 1)
            ->where('topics.0.id', $matchingTopic->id)
        );
});

test('channels forum view groups visible topics by category', function () {
    $member = createForumTopicMember();
    $reactor = createForumTopicMember();
    $category = ForumCategory::factory()->create(['title' => 'Choir news']);
    $topic = createForumTopic($category, $member, ['title' => 'Summer concert']);
    $topic->reactions()->create(['membership_id' => $reactor->id, 'emoji' => '❤️']);

    $ensemble = Ensemble::factory()->create();
    $restrictedCategory = ForumCategory::factory()->create(['is_choir_wide' => false]);
    $restrictedCategory->ensembles()->attach($ensemble);
    createForumTopic($restrictedCategory, $member, ['title' => 'Private rehearsal']);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?view=channels')
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('view', 'channels')
            ->where('groupByCategory', true)
            ->has('topics', 1)
            ->where('topics.0.category_title', 'Choir news')
            ->where('topics.0.id', $topic->id)
            ->where('topics.0.author_membership_id', $member->id)
            ->where('topics.0.author_avatar_url', $member->user->avatar_url)
            ->where('topics.0.reactions.0.count', 1)
            ->where('topics.0.reactions.0.reactors.0.name', $reactor->user->name)
        );
});

test('latest and by-channel forum views include the latest pinned topic from an accessible channel', function (string $view) {
    $member = createForumTopicMember();
    $category = ForumCategory::factory()->create(['title' => 'Choir news']);
    $olderPinnedTopic = createForumTopic($category, $member, [
        'title' => 'Older pinned thread',
        'is_pinned' => true,
    ]);
    $latestPinnedTopic = createForumTopic($category, $member, [
        'title' => 'Latest pinned thread',
        'is_pinned' => true,
    ]);
    $olderPinnedTopic->forceFill(['created_at' => now()->subDay()])->save();
    $latestPinnedTopic->forceFill(['created_at' => now()])->save();

    $restrictedCategory = ForumCategory::factory()->create([
        'title' => 'Private rehearsals',
        'is_choir_wide' => false,
    ]);
    $restrictedPinnedTopic = createForumTopic($restrictedCategory, $member, [
        'title' => 'Restricted pinned thread',
        'is_pinned' => true,
    ]);
    $restrictedPinnedTopic->forceFill(['created_at' => now()->addDay()])->save();

    $url = the_tenant_route('forum.topics.index') . ($view === 'channels' ? '?view=channels' : '');

    $this->actingAs($member->user)
        ->get($url)
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('view', $view)
            ->has('latestPinnedTopic')
            ->where('latestPinnedTopic.id', $latestPinnedTopic->id)
            ->where('latestPinnedTopic.title', 'Latest pinned thread')
            ->where('latestPinnedTopic.category_title', 'Choir news')
        );
})->with([
    'latest view' => 'latest',
    'by-channel view' => 'channels',
]);

test('forum topic views use the latest list and keep pinned threads above the selected sort', function () {
    $member = createForumTopicMember();
    $replyAuthor = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $recentTopic = createForumTopic($category, $member, ['title' => 'Newest thread']);
    $activeTopic = createForumTopic($category, $member, ['title' => 'Recently active thread']);
    $pinnedTopic = createForumTopic($category, $member, ['title' => 'Pinned thread', 'is_pinned' => true]);

    $recentTopic->forceFill(['created_at' => now()->subDay()])->save();
    $activeTopic->forceFill(['created_at' => now()->subDays(5)])->save();
    $pinnedTopic->forceFill(['created_at' => now()->subDays(10)])->save();

    ForumReply::factory()->create([
        'forum_topic_id' => $recentTopic->id,
        'membership_id' => $replyAuthor->id,
        'created_at' => now()->subDays(4),
    ]);
    ForumReply::factory()->create([
        'forum_topic_id' => $activeTopic->id,
        'membership_id' => $replyAuthor->id,
        'created_at' => now()->subDay(),
    ]);
    ForumReply::factory()->create([
        'forum_topic_id' => $pinnedTopic->id,
        'membership_id' => $replyAuthor->id,
        'created_at' => now()->subDays(3),
    ]);
    $member->forumTopicFollows()->create(['forum_topic_id' => $activeTopic->id]);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?view=following&sort=activity&sortDir=desc')
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('view', 'following')
            ->where('sort', 'activity')
            ->where('sortDir', 'desc')
            ->where('groupByCategory', false)
            ->has('topics', 1)
            ->where('topics.0.id', $activeTopic->id)
        );

    $member->forumTopicFollows()->create(['forum_topic_id' => $recentTopic->id]);
    $member->forumTopicFollows()->create(['forum_topic_id' => $pinnedTopic->id]);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?sort=activity&sortDir=desc')
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topics.0.id', $pinnedTopic->id)
            ->where('topics.1.id', $activeTopic->id)
            ->where('topics.2.id', $recentTopic->id)
        );
});

test('channels forum view uses the same topic list and groups threads by channel', function () {
    $member = createForumTopicMember();
    $announcements = ForumCategory::factory()->create(['title' => 'Announcements']);
    $rehearsals = ForumCategory::factory()->create(['title' => 'Rehearsals']);
    $announcementTopic = createForumTopic($announcements, $member, ['title' => 'Concert details']);
    $rehearsalTopic = createForumTopic($rehearsals, $member, ['title' => 'Warm-up']);

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index') . '?view=channels')
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Index')
            ->where('view', 'channels')
            ->where('groupByCategory', true)
            ->where('topics.0.id', $announcementTopic->id)
            ->where('topics.0.category_title', 'Announcements')
            ->where('topics.1.id', $rehearsalTopic->id)
            ->where('topics.1.category_title', 'Rehearsals')
        );
});

test('members can open dedicated thread creation pages with the selected channel', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create(['title' => 'Announcements']);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.topics.create', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Create')
            ->where('category.id', $category->id)
            ->where('category.title', 'Announcements')
            ->has('topicCategories', 1)
        );
});

test('members can open a channel-agnostic thread creation page with only accessible channels', function () {
    $membership = createForumTopicMember();
    $accessibleCategory = ForumCategory::factory()->create(['title' => 'Announcements']);
    ForumCategory::factory()->create(['title' => 'Private rehearsals', 'is_choir_wide' => false]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.topics.create'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Create')
            ->where('category', null)
            ->has('topicCategories', 1)
            ->where('topicCategories.0.id', $accessibleCategory->id)
            ->where('topicCategories.0.title', 'Announcements')
            ->missing('topicCategories.1')
        );
});

test('thread and reply editors receive only active singers who can access the channel', function () {
    $member = createForumTopicMember();
    $mentionableSinger = createForumTopicMember();
    $inaccessibleSinger = createForumTopicMember();
    $inactiveSinger = createForumTopicMember();
    $accessibleEnsemble = Ensemble::factory()->create();
    $inaccessibleEnsemble = Ensemble::factory()->create();
    Enrolment::factory()->create([
        'membership_id' => $member->id,
        'ensemble_id' => $accessibleEnsemble->id,
    ]);
    Enrolment::factory()->create([
        'membership_id' => $mentionableSinger->id,
        'ensemble_id' => $accessibleEnsemble->id,
    ]);
    Enrolment::factory()->create([
        'membership_id' => $inaccessibleSinger->id,
        'ensemble_id' => $inaccessibleEnsemble->id,
    ]);
    Enrolment::factory()->create([
        'membership_id' => $inactiveSinger->id,
        'ensemble_id' => $accessibleEnsemble->id,
    ]);
    $inactiveSinger->statuses()->update(['status' => SingerStatus::INACTIVE_MEMBERS->value]);
    expect($inactiveSinger->fresh()->status->status)->toBe(SingerStatus::INACTIVE_MEMBERS);
    $category = ForumCategory::factory()->create(['is_choir_wide' => false]);
    $category->ensembles()->attach($accessibleEnsemble);
    $topic = createForumTopic($category, $member);
    $assertMentionableSingers = fn(Collection $singers): bool => $singers
        ->contains(fn(array $singer): bool => $singer['id'] === $mentionableSinger->id
            && $singer['name'] === $mentionableSinger->user->name
            && $singer['avatar_url'] === $mentionableSinger->user->avatar_url)
        && $singers->doesntContain(fn(array $singer): bool => in_array($singer['id'], [
            $member->id,
            $inactiveSinger->id,
        ], true));

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.create'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Create')
            ->where('mentionableSingersByCategory.'.$category->id, $assertMentionableSingers)
        );

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Show')
            ->where('mentionableSingers', $assertMentionableSingers)
        );
});

test('members cannot open thread creation pages for inaccessible channels', function () {
    $membership = createForumTopicMember();
    $category = ForumCategory::factory()->create(['is_choir_wide' => false]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.topics.create', ['forum_category' => $category]))
        ->assertForbidden();
});

test('thread authors can open the dedicated edit page but other members cannot', function () {
    $author = createForumTopicMember();
    $otherMember = createForumTopicMember();
    $category = ForumCategory::factory()->create();
    $topic = createForumTopic($category, $author);

    $this->actingAs($author->user)
        ->get(the_tenant_route('forum.topics.edit', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Topics/Edit')
            ->where('topic.id', $topic->id)
            ->where('topic.title', $topic->title)
            ->where('category.id', $category->id)
        );

    $this->actingAs($otherMember->user)
        ->get(the_tenant_route('forum.topics.edit', ['forum_topic' => $topic]))
        ->assertForbidden();
});

test('members cannot attach songs or events from ensembles they cannot access', function () {
    $member = createForumTopicMember();
    $visibleEnsemble = Ensemble::factory()->create();
    $hiddenEnsemble = Ensemble::factory()->create();
    Enrolment::factory()->create([
        'membership_id' => $member->id,
        'ensemble_id' => $visibleEnsemble->id,
    ]);
    $activeSongStatus = SongStatus::query()->where('title', 'Active')->firstOrFail();
    $song = Song::factory()->create(['status_id' => $activeSongStatus->id]);
    $song->ensembles()->attach($hiddenEnsemble);
    $event = Event::factory()->create();
    $event->ensembles()->attach($hiddenEnsemble);
    $storeTopicUrl = the_tenant_route('forum.categories.topics.store', [
        'forum_category' => ForumCategory::factory()->create(),
    ]);

    collect(['song' => $song, 'event' => $event])
        ->each(function (Event|Song $attachable, string $type) use ($member, $storeTopicUrl): void {
            $this->actingAs($member->user)
                ->post($storeTopicUrl, [
                    'title' => 'Attachment privacy check',
                    'body' => 'This topic must not keep an inaccessible attachment.',
                    'attachable_type' => $type,
                    'attachable_id' => $attachable->id,
                ])
                ->assertSessionHasErrors('attachable_id');
        });

    expect(ForumTopic::query()->count())->toBe(0);
});

test('topic list and detail hide inaccessible event metadata', function () {
    $member = createForumTopicMember();
    $visibleEnsemble = Ensemble::factory()->create();
    $hiddenEnsemble = Ensemble::factory()->create();
    Enrolment::factory()->create([
        'membership_id' => $member->id,
        'ensemble_id' => $visibleEnsemble->id,
    ]);
    $event = Event::factory()->create(['title' => 'Private ensemble event']);
    $event->ensembles()->attach($hiddenEnsemble);
    $topic = createForumTopic(ForumCategory::factory()->create(), $member);
    $topic->attachable()->associate($event);
    $topic->save();

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topics.0.attachable', null)
        );

    $this->actingAs($member->user)
        ->get(the_tenant_route('forum.topics.show', ['forum_topic' => $topic]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->where('topic.attachable', null)
        );
});
