<?php

use App\Features\ForumFeature;
use App\Models\Tenant;
use App\Models\User;
use App\Navigation\Navigation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

it('allows super admins to enable forum for one tenant from the central tenant page', function () {
    $tenant = Tenant::factory()->create(['timezone' => 'Australia/Perth']);
    $otherTenant = Tenant::factory()->create(['timezone' => 'Australia/Perth']);
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);
    $this->actingAs($superAdmin);

    $this->get(route('central.tenants.show', $tenant))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('forum_enabled', false));

    $this->put(route('central.tenants.forum-feature.update', $tenant), ['enabled' => 'invalid'])
        ->assertSessionHasErrors('enabled');

    expect(ForumFeature::tenantEnabled($tenant))->toBeFalse();

    $this->put(route('central.tenants.forum-feature.update', $tenant), ['enabled' => true])
        ->assertRedirect();

    expect(ForumFeature::tenantEnabled($tenant))->toBeTrue()
        ->and(ForumFeature::tenantEnabled($otherTenant))->toBeFalse();

    $this->get(route('central.tenants.show', $tenant))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('forum_enabled', true));

    $this->put(route('central.tenants.forum-feature.update', $tenant), ['enabled' => false])
        ->assertRedirect();

    expect(ForumFeature::tenantEnabled($tenant))->toBeFalse();
});

it('does not allow non-super admins to change the tenant forum flag', function () {
    $tenant = Tenant::factory()->create(['timezone' => 'Australia/Perth']);

    $this->actingAs(User::factory()->create())
        ->put(route('central.tenants.forum-feature.update', $tenant), ['enabled' => true])
        ->assertRedirect('/');

    expect(ForumFeature::tenantEnabled($tenant))->toBeFalse();
});

it('hides forum navigation and rejects forum routes until enabled for the tenant', function () {
    $tenant = tenant();
    $this->actingAsRole('Admin');
    $tenantRouteParameters = ['tenant' => $tenant->id];

    expect(collect(app(Navigation::class)->get($tenant->id))->pluck('name'))
        ->not->toContain('Discussions');

    $this->get(route('forum.categories.index', $tenantRouteParameters))
        ->assertNotFound();

    $this->get(route('find.forum-topic-attachables', $tenantRouteParameters))
        ->assertNotFound();

    ForumFeature::setTenantEnabled($tenant, true);

    expect(collect(app(Navigation::class)->get($tenant->id))->pluck('name'))
        ->toContain('Discussions');

    $this->get(route('forum.categories.index', $tenantRouteParameters))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('forumEnabled', true));

    $this->get(route('find.forum-topic-attachables', $tenantRouteParameters))
        ->assertOk();
});
