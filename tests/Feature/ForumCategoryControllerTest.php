<?php

use App\Enums\SingerStatus;
use App\Features\ForumFeature;
use App\Models\Ensemble;
use App\Models\ForumCategory;
use App\Models\Membership;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\VoicePart;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    ForumFeature::setTenantEnabled(tenant(), true);
});

function createForumMember(array $abilities = []): Membership
{
    $role = Role::create([
        'name' => 'Forum role ' . fake()->unique()->word(),
        'abilities' => $abilities,
    ]);
    $membership = Membership::factory()->create();
    $membership->roles()->attach($role);

    return $membership;
}

test('active members see channels available to all ensembles and matching ensemble channels only', function () {
    $matchingEnsemble = Ensemble::factory()->create(['name' => 'Alto Ensemble']);
    $otherEnsemble = Ensemble::factory()->create(['name' => 'Tenor Ensemble']);
    $membership = createForumMember();
    $membership->enrolments()->create([
        'ensemble_id' => $matchingEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);

    $choirWideCategory = ForumCategory::create(['title' => 'All Ensembles']);
    $matchingCategory = ForumCategory::create(['title' => 'Alto only', 'is_choir_wide' => false]);
    $matchingCategory->ensembles()->attach($matchingEnsemble);
    ForumCategory::create(['title' => 'Tenor only', 'is_choir_wide' => false])
        ->ensembles()
        ->attach($otherEnsemble);

    $user = $membership->user;

    expect($user->can('view', $choirWideCategory))->toBeTrue()
        ->and($user->can('view', $matchingCategory))->toBeTrue()
        ->and($user->can('view', ForumCategory::query()->where('title', 'Tenor only')->firstOrFail()))
        ->toBeFalse();

    $this->actingAs($user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Index')
            ->has('categories', 2)
            ->where('categories.0.title', $choirWideCategory->title)
            ->where('categories.1.title', $matchingCategory->title)
        );
});

test('category index only queries visible category ids once', function () {
    $manager = createForumMember(['forum_categories_manage']);
    ForumCategory::factory()->count(3)->create();
    $categoryQueries = [];

    DB::listen(static function (QueryExecuted $query) use (&$categoryQueries): void {
        if (str_contains($query->sql, 'forum_categories')) {
            $categoryQueries[] = $query->sql;
        }
    });

    $this->actingAs($manager->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page->has('categories', 3));

    expect($categoryQueries)->toHaveCount(2);
});

test('channel index shows the ensemble column only when the choir does not have one ensemble', function () {
    $manager = createForumMember(['forum_categories_manage']);
    Ensemble::factory()->create();

    $this->actingAs($manager->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertInertia(fn(AssertableInertia $page) => $page->where('showEnsemblesColumn', false));

    Ensemble::factory()->create();

    $this->get(the_tenant_route('forum.categories.index'))
        ->assertInertia(fn(AssertableInertia $page) => $page->where('showEnsemblesColumn', true));
});

test('inactive memberships cannot access forum channels', function () {
    $membership = createForumMember();
    $membership->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertForbidden();
});

test('members without the category management ability cannot create categories', function () {
    $category = ForumCategory::create(['title' => 'Protected category']);
    $membership = createForumMember();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.store'), ['title' => 'Unauthorized'])
        ->assertForbidden();

    $this->put(the_tenant_route('forum.categories.update', ['forum_category' => $category]), [
        'title' => 'Unauthorized update',
    ])->assertForbidden();

    $this->delete(the_tenant_route('forum.categories.destroy', ['forum_category' => $category]))
        ->assertForbidden();

    expect(ForumCategory::query()->where('title', 'Unauthorized')->exists())->toBeFalse();
    expect($category->refresh()->title)->toBe('Protected category');
});

test('members with the category management ability can create update and delete categories', function () {
    $membership = createForumMember(['forum_categories_manage']);
    $ensemble = Ensemble::factory()->create();

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.store'), [
            'title' => 'Rehearsal Planning',
            'description' => 'Planning notes for rehearsals.',
            'colour' => 'teal',
            'ensemble_ids' => [$ensemble->id],
        ])
        ->assertRedirect();

    $category = ForumCategory::query()->where('title', 'Rehearsal Planning')->firstOrFail();
    expect($category->is_choir_wide)->toBeFalse()
        ->and($category->description)->toBe('Planning notes for rehearsals.')
        ->and($category->colour)->toBe('teal')
        ->and($category->ensembles->modelKeys())->toBe([$ensemble->id]);

    $this->put(the_tenant_route('forum.categories.update', ['forum_category' => $category]), [
        'title' => 'Performance Planning',
        'description' => 'Plans for upcoming performances.',
        'colour' => 'rose',
        'ensemble_ids' => [],
    ])->assertRedirect();

    expect($category->refresh()->title)->toBe('Performance Planning')
        ->and($category->description)->toBe('Plans for upcoming performances.')
        ->and($category->colour)->toBe('rose')
        ->and($category->is_choir_wide)->toBeTrue()
        ->and($category->ensembles)->toBeEmpty();

    $this->delete(the_tenant_route('forum.categories.destroy', ['forum_category' => $category]), [
        'confirmation' => 'DELETE',
    ])
        ->assertRedirect();

    expect(ForumCategory::withTrashed()->findOrFail($category->id)->trashed())->toBeTrue();
});

test('channel managers cannot save a colour outside the picker palette', function () {
    $membership = createForumMember(['forum_categories_manage']);
    $category = ForumCategory::factory()->create(['title' => 'Announcements', 'colour' => 'blue']);

    $this->actingAs($membership->user)
        ->put(the_tenant_route('forum.categories.update', ['forum_category' => $category]), [
            'title' => 'Announcements',
            'colour' => 'not-a-picker-option',
        ])
        ->assertSessionHasErrors(['colour' => 'The selected colour is invalid.']);

    expect($category->refresh()->colour)->toBe('blue');
});

test('creating a category without selected ensembles makes it available to all ensembles', function () {
    $membership = createForumMember(['forum_categories_manage']);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.store'), [
            'title' => 'All Members',
            'ensemble_ids' => [],
        ])
        ->assertRedirect();

    $category = ForumCategory::query()->where('title', 'All Members')->firstOrFail();

    expect($category->is_choir_wide)->toBeTrue()
        ->and($category->ensembles)->toBeEmpty();
});

test('deleting a category requires the DELETE confirmation', function () {
    $membership = createForumMember(['forum_categories_manage']);
    $category = ForumCategory::factory()->create();

    $this->actingAs($membership->user)
        ->delete(the_tenant_route('forum.categories.destroy', ['forum_category' => $category]))
        ->assertSessionHasErrors('confirmation');

    $this->delete(the_tenant_route('forum.categories.destroy', ['forum_category' => $category]), [
        'confirmation' => 'delete',
    ])
        ->assertSessionHasErrors('confirmation');

    expect($category->refresh()->trashed())->toBeFalse();

    $this->delete(the_tenant_route('forum.categories.destroy', ['forum_category' => $category]), [
        'confirmation' => 'DELETE',
    ])->assertRedirect();

    expect($category->refresh()->trashed())->toBeTrue();
});

test('channel listing is scoped to the current tenant', function () {
    $membership = createForumMember();
    $currentTenant = tenant();
    $otherTenant = Tenant::factory()->create(['id' => 'other-choir']);

    tenancy()->initialize($otherTenant);
    ForumCategory::create(['title' => 'Other tenant category']);
    tenancy()->initialize($currentTenant);

    $currentCategory = ForumCategory::create(['title' => 'Current tenant category']);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Index')
            ->has('categories', 1)
            ->where('categories.0.title', $currentCategory->title)
        );
});

test('category managers cannot assign an ensemble from another tenant', function () {
    $membership = createForumMember(['forum_categories_manage']);
    $currentTenant = tenant();
    $otherTenant = Tenant::factory()->create(['id' => 'other-choir']);

    tenancy()->initialize($otherTenant);
    $otherEnsemble = Ensemble::factory()->create();
    tenancy()->initialize($currentTenant);

    $this->actingAs($membership->user)
        ->post(the_tenant_route('forum.categories.store'), [
            'title' => 'Invalid category',
            'ensemble_ids' => [$otherEnsemble->id],
        ])
        ->assertSessionHasErrors('ensemble_ids.0');

    expect(ForumCategory::query()->where('title', 'Invalid category')->exists())->toBeFalse();
});

test('member-target categories are visible to matched singers and assigned moderators only', function () {
    $singerTarget = createForumMember();
    $roleTarget = createForumMember();
    $voicePartTarget = createForumMember();
    $unmatchedSinger = createForumMember();
    $moderator = createForumMember();
    $role = Role::create(['name' => 'Visibility Role', 'abilities' => []]);
    $voicePart = VoicePart::factory()->create();
    $ensemble = Ensemble::factory()->create();

    $roleTarget->roles()->attach($role);
    $voicePartTarget->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => $voicePart->id,
    ]);

    $category = ForumCategory::create(['title' => 'Targeted Channel']);
    $category->syncAudience([
        'member_singer_ids' => [$singerTarget->user_id],
        'member_role_ids' => [$role->id],
        'member_voice_part_ids' => [$voicePart->id],
        'moderator_ids' => [$moderator->user_id],
    ]);

    expect($singerTarget->user->can('view', $category))->toBeTrue()
        ->and($roleTarget->user->can('view', $category))->toBeTrue()
        ->and($voicePartTarget->user->can('view', $category))->toBeTrue()
        ->and($moderator->user->can('view', $category))->toBeTrue()
        ->and($unmatchedSinger->user->can('view', $category))->toBeFalse();
});

test('a deleted member target does not make its channel available to all members', function () {
    $membership = createForumMember();
    $role = Role::create(['name' => 'Deleted Target Role', 'abilities' => []]);
    $category = ForumCategory::create(['title' => 'Deleted Target Channel']);
    $category->syncAudience([
        'member_singer_ids' => [],
        'member_role_ids' => [$role->id],
        'member_voice_part_ids' => [],
        'moderator_ids' => [],
    ]);

    $role->delete();

    expect($membership->user->can('view', $category))->toBeFalse()
        ->and(ForumCategory::query()->visibleTo($membership->user)->whereKey($category->id)->exists())->toBeFalse();
});

test('category managers persist channel member targets and moderators when creating and updating', function () {
    $manager = createForumMember(['forum_categories_manage']);
    $selectedSinger = createForumMember();
    $replacementSinger = createForumMember();
    $moderator = createForumMember();
    $replacementModerator = createForumMember();
    $role = Role::create(['name' => 'Channel Role', 'abilities' => []]);
    $voicePart = VoicePart::factory()->create();
    $ensemble = Ensemble::factory()->create();

    $this->actingAs($manager->user)
        ->post(the_tenant_route('forum.categories.store'), [
            'title' => 'Targeted Channel',
            'ensemble_ids' => [$ensemble->id],
            'member_singer_ids' => [$selectedSinger->user_id],
            'member_role_ids' => [$role->id],
            'member_voice_part_ids' => [$voicePart->id],
            'moderator_ids' => [$moderator->user_id],
        ])
        ->assertRedirect();

    $category = ForumCategory::query()->where('title', 'Targeted Channel')->firstOrFail();

    expect($category->member_users->modelKeys())->toBe([$selectedSinger->user_id])
        ->and($category->member_roles->modelKeys())->toBe([$role->id])
        ->and($category->member_voice_parts->modelKeys())->toBe([$voicePart->id])
        ->and($category->moderators->modelKeys())->toBe([$moderator->user_id]);

    $this->put(the_tenant_route('forum.categories.update', ['forum_category' => $category]), [
        'title' => 'Updated Channel',
        'ensemble_ids' => [],
        'member_singer_ids' => [$replacementSinger->user_id],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'moderator_ids' => [$replacementModerator->user_id],
    ])->assertRedirect();

    expect($category->refresh()->member_users->modelKeys())->toBe([$replacementSinger->user_id])
        ->and($category->member_roles)->toBeEmpty()
        ->and($category->member_voice_parts)->toBeEmpty()
        ->and($category->moderators->modelKeys())->toBe([$replacementModerator->user_id]);
});

test('category managers cannot assign singers roles voice parts or moderators from another tenant', function () {
    $manager = createForumMember(['forum_categories_manage']);
    $currentTenant = tenant();
    $otherTenant = Tenant::factory()->create(['id' => 'other-channel-target-tenant']);

    tenancy()->initialize($otherTenant);
    $otherMembership = Membership::factory()->create();
    $otherRole = Role::factory()->create();
    $otherVoicePart = VoicePart::factory()->create();
    tenancy()->initialize($currentTenant);

    $this->actingAs($manager->user)
        ->post(the_tenant_route('forum.categories.store'), [
            'title' => 'Invalid Targets',
            'member_singer_ids' => [$otherMembership->user_id],
            'member_role_ids' => [$otherRole->id],
            'member_voice_part_ids' => [$otherVoicePart->id],
            'moderator_ids' => [$otherMembership->user_id],
        ])
        ->assertSessionHasErrors([
            'member_singer_ids.0',
            'member_role_ids.0',
            'member_voice_part_ids.0',
            'moderator_ids.0',
        ]);

    expect(ForumCategory::query()->where('title', 'Invalid Targets')->exists())->toBeFalse();
});

test('member preview returns the union of targets narrowed by ensembles and excludes inactive members', function () {
    $manager = createForumMember(['forum_categories_manage']);
    $ensemble = Ensemble::factory()->create();
    $otherEnsemble = Ensemble::factory()->create();
    $singerTarget = createForumMember();
    $roleTarget = createForumMember();
    $voicePartTarget = createForumMember();
    $outsideEnsemble = createForumMember();
    $inactiveTarget = createForumMember();
    $unmatchedSinger = createForumMember();
    $role = Role::create(['name' => 'Preview Role', 'abilities' => []]);
    $voicePart = VoicePart::factory()->create();

    $roleTarget->roles()->attach($role);
    $outsideEnsemble->roles()->attach($role);
    $inactiveTarget->roles()->attach($role);

    $singerTarget->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $roleTarget->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $voicePartTarget->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => $voicePart->id,
    ]);
    $outsideEnsemble->enrolments()->create([
        'ensemble_id' => $otherEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $inactiveTarget->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $inactiveTarget->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);
    $unmatchedSinger->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);

    $response = $this->actingAs($manager->user)
        ->postJson(the_tenant_route('forum.categories.member-preview'), [
            'member_singer_ids' => [$singerTarget->user_id],
            'member_role_ids' => [$role->id],
            'member_voice_part_ids' => [$voicePart->id],
            'ensemble_ids' => [$ensemble->id],
        ]);

    $response->assertSuccessful()
        ->assertJsonCount(3)
        ->assertJsonFragment(['id' => $singerTarget->user_id, 'name' => $singerTarget->user->name])
        ->assertJsonFragment(['id' => $roleTarget->user_id, 'name' => $roleTarget->user->name])
        ->assertJsonFragment(['id' => $voicePartTarget->user_id, 'name' => $voicePartTarget->user->name])
        ->assertJsonMissing(['id' => $outsideEnsemble->user_id])
        ->assertJsonMissing(['id' => $inactiveTarget->user_id])
        ->assertJsonMissing(['id' => $unmatchedSinger->user_id]);

    $previewMembers = collect($response->json())->keyBy('id');

    expect($previewMembers->get($roleTarget->user_id)['roles'])
        ->toContain(['id' => $role->id, 'name' => $role->name])
        ->and($previewMembers->get($voicePartTarget->user_id)['voice_parts'])
        ->toContain([
            'id' => $voicePart->id,
            'title' => $voicePart->title,
            'colour' => $voicePart->colour,
        ])
        ->and($previewMembers->get($singerTarget->user_id))
        ->toHaveKey('avatar_url');
});

test('member preview includes all active members when no targets are selected', function () {
    $manager = createForumMember(['forum_categories_manage']);
    $ensemble = Ensemble::factory()->create();
    $otherEnsemble = Ensemble::factory()->create();
    $inEnsemble = createForumMember();
    $outsideEnsemble = createForumMember();
    $inactiveMember = createForumMember();
    $unaffiliatedMember = createForumMember();

    collect([$inEnsemble, $inactiveMember])->each(fn(Membership $membership) => $membership->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]));
    $outsideEnsemble->enrolments()->create([
        'ensemble_id' => $otherEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $inactiveMember->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);

    $this->actingAs($manager->user)
        ->postJson(the_tenant_route('forum.categories.member-preview'), [
            'member_singer_ids' => [],
            'member_role_ids' => [],
            'member_voice_part_ids' => [],
            'ensemble_ids' => [$ensemble->id],
        ])
        ->assertSuccessful()
        ->assertJsonCount(1)
        ->assertJsonFragment(['id' => $inEnsemble->user_id, 'name' => $inEnsemble->user->name])
        ->assertJsonMissing(['id' => $inactiveMember->user_id]);

    $this->postJson(the_tenant_route('forum.categories.member-preview'), [
        'member_singer_ids' => [],
        'member_role_ids' => [],
        'member_voice_part_ids' => [],
        'ensemble_ids' => [],
    ])
        ->assertSuccessful()
        ->assertJsonCount(5);
});

test('only channel managers can request a member preview', function () {
    $membership = createForumMember();

    $this->actingAs($membership->user)
        ->postJson(the_tenant_route('forum.categories.member-preview'), [])
        ->assertForbidden();
});

test('deleting an ensemble does not make its restricted category available to all ensembles', function () {
    $membership = createForumMember();
    $ensemble = Ensemble::factory()->create();
    $category = ForumCategory::create([
        'title' => 'Retired ensemble category',
        'is_choir_wide' => false,
    ]);
    $category->ensembles()->attach($ensemble);

    $ensemble->delete();

    expect($membership->user->can('view', $category))->toBeFalse();

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page->has('categories', 0));
});

test('channel managers can view the channel management page', function () {
    $membership = createForumMember(['forum_categories_manage']);
    $category = ForumCategory::create(['title' => 'Announcements']);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Index')
            ->has('categories', 1)
            ->where('categories.0.title', $category->title)
            ->where('canManageCategories', true)
        );
});

test('active members can view channels without management actions', function () {
    $membership = createForumMember();
    ForumCategory::create(['title' => 'Announcements']);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.index'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Index')
            ->where('canManageCategories', false)
        );
});

test('channel managers can open dedicated create and edit pages', function () {
    $membership = createForumMember(['forum_categories_manage']);
    $ensemble = Ensemble::factory()->create(['name' => 'Sopranos']);
    $voicePart = VoicePart::factory()->create(['title' => 'Alto', 'colour' => 'blue']);
    $category = ForumCategory::factory()->create([
        'title' => 'Announcements',
        'description' => 'News and announcements for members.',
        'colour' => 'cyan',
        'is_choir_wide' => false,
    ]);
    $category->ensembles()->attach($ensemble);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.create'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Create')
            ->has('ensembles', 1)
            ->where('voiceParts', fn($voiceParts): bool => $voiceParts->contains(
                fn(array $voicePartOption): bool => $voicePartOption['id'] === $voicePart->id
                    && $voicePartOption['colour'] === 'blue'
            ))
        );

    $this->get(the_tenant_route('forum.categories.edit', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Edit')
            ->where('category.id', $category->id)
            ->where('category.title', 'Announcements')
            ->where('category.description', 'News and announcements for members.')
            ->where('category.colour', 'cyan')
            ->where('category.ensembles.0.id', $ensemble->id)
            ->where('voiceParts', fn($voiceParts): bool => $voiceParts->contains(
                fn(array $voicePartOption): bool => $voicePartOption['id'] === $voicePart->id
                    && $voicePartOption['colour'] === 'blue'
            ))
        );
});

test('members without channel management permission cannot open channel form pages', function () {
    $membership = createForumMember();
    $category = ForumCategory::factory()->create();

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.create'))
        ->assertForbidden();

    $this->get(the_tenant_route('forum.categories.edit', ['forum_category' => $category]))
        ->assertForbidden();
});
