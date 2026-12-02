<?php

use App\Enums\SingerStatus;
use App\Models\Ensemble;
use App\Models\ForumCategory;
use App\Models\Membership;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\VoicePart;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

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

test('active members see choir-wide and matching ensemble channels only', function () {
    $matchingEnsemble = Ensemble::factory()->create(['name' => 'Alto Ensemble']);
    $otherEnsemble = Ensemble::factory()->create(['name' => 'Tenor Ensemble']);
    $membership = createForumMember();
    $membership->enrolments()->create([
        'ensemble_id' => $matchingEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);

    $choirWideCategory = ForumCategory::create(['title' => 'Choir-wide']);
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
            ->where('categories.0.title', $matchingCategory->title)
            ->where('categories.1.title', $choirWideCategory->title)
        );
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
            'ensemble_ids' => [$ensemble->id],
        ])
        ->assertRedirect();

    $category = ForumCategory::query()->where('title', 'Rehearsal Planning')->firstOrFail();
    expect($category->is_choir_wide)->toBeFalse()
        ->and($category->description)->toBe('Planning notes for rehearsals.')
        ->and($category->ensembles->modelKeys())->toBe([$ensemble->id]);

    $this->put(the_tenant_route('forum.categories.update', ['forum_category' => $category]), [
        'title' => 'Performance Planning',
        'description' => 'Plans for upcoming performances.',
        'ensemble_ids' => [],
    ])->assertRedirect();

    expect($category->refresh()->title)->toBe('Performance Planning')
        ->and($category->description)->toBe('Plans for upcoming performances.')
        ->and($category->is_choir_wide)->toBeTrue()
        ->and($category->ensembles)->toBeEmpty();

    $this->delete(the_tenant_route('forum.categories.destroy', ['forum_category' => $category]), [
        'confirmation' => 'DELETE',
    ])
        ->assertRedirect();

    expect(ForumCategory::withTrashed()->findOrFail($category->id)->trashed())->toBeTrue();
});

test('creating a category without selected ensembles makes it choir-wide', function () {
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

test('deleting an ensemble does not make its restricted category choir-wide', function () {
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
    $category = ForumCategory::factory()->create([
        'title' => 'Announcements',
        'description' => 'News and announcements for members.',
        'is_choir_wide' => false,
    ]);
    $category->ensembles()->attach($ensemble);

    $this->actingAs($membership->user)
        ->get(the_tenant_route('forum.categories.create'))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Create')
            ->has('ensembles', 1)
        );

    $this->get(the_tenant_route('forum.categories.edit', ['forum_category' => $category]))
        ->assertOk()
        ->assertInertia(fn(AssertableInertia $page) => $page
            ->component('Forum/Channels/Edit')
            ->where('category.id', $category->id)
            ->where('category.title', 'Announcements')
            ->where('category.description', 'News and announcements for members.')
            ->where('category.ensembles.0.id', $ensemble->id)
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
