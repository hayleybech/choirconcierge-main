<?php

use App\Features\InboxFeature;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Laravel\Pennant\Feature;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->tenancy = false;
});

it('starts tenant inbox rollout disabled and restricts changes to super admins', function () {
    $tenant = Tenant::factory()->create(['timezone' => 'Australia/Perth']);
    $otherTenant = Tenant::factory()->create(['timezone' => 'Australia/Perth']);
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);
    $this->actingAs($superAdmin);

    $this->get(route('central.tenants.show', $tenant))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('inbox_enabled', false));

    $this->put(route('central.tenants.inbox-feature.update', $tenant), ['enabled' => 'invalid'])
        ->assertSessionHasErrors('enabled');

    expect(Feature::for($tenant)->active('inbox'))->toBeFalse();

    $this->put(route('central.tenants.inbox-feature.update', $tenant), ['enabled' => true])
        ->assertRedirect();

    expect(Feature::for($tenant)->active('inbox'))->toBeTrue();
    expect(Feature::for($otherTenant)->active('inbox'))->toBeFalse();

    $this->actingAs(User::factory()->create())
        ->put(route('central.tenants.inbox-feature.update', $tenant), ['enabled' => false])
        ->assertRedirect('/');

    expect(Feature::for($tenant)->active('inbox'))->toBeTrue();
});

it('shows inbox preview in labs only to super admins and toggles the personal override', function () {
    $tenantWithInbox = Tenant::factory()->create(['timezone' => 'Australia/Perth']);
    $tenantWithoutInbox = Tenant::factory()->create(['timezone' => 'Australia/Perth']);
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);
    Feature::for($tenantWithInbox)->activate('inbox');
    Feature::for($superAdmin)->deactivate(InboxFeature::SUPER_ADMIN_OVERRIDE_FEATURE);

    expect(InboxFeature::personalOverride($superAdmin))->toBeNull()
        ->and(InboxFeature::isEnabledFor($tenantWithInbox, $superAdmin))->toBeTrue()
        ->and(InboxFeature::isEnabledFor($tenantWithoutInbox, $superAdmin))->toBeFalse();

    $this->actingAs($superAdmin)
        ->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('labs', 2)
            ->where('labs.1.key', 'inbox-preview')
            ->where('labs.1.enabled', false));

    $this->put(route('central.account.labs.inbox-preview.update'), ['enabled' => true])
        ->assertRedirect(route('central.account.edit', ['tab' => 'labs']));

    expect(InboxFeature::personalOverride($superAdmin))->toBeTrue()
        ->and(InboxFeature::isEnabledFor($tenantWithInbox, $superAdmin))->toBeTrue()
        ->and(InboxFeature::isEnabledFor($tenantWithoutInbox, $superAdmin))->toBeTrue();

    $this->put(route('central.account.labs.inbox-preview.update'), ['enabled' => false])
        ->assertRedirect(route('central.account.edit', ['tab' => 'labs']));

    expect(InboxFeature::personalOverride($superAdmin))->toBeNull()
        ->and(InboxFeature::isEnabledFor($tenantWithInbox, $superAdmin))->toBeTrue()
        ->and(InboxFeature::isEnabledFor($tenantWithoutInbox, $superAdmin))->toBeFalse();
});

it('does not allow non-super admins to change the personal override', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('labs', 1)
            ->where('labs.0.key', 'pitch-charge'));

    $this->put(route('central.account.labs.inbox-preview.update'), ['enabled' => true])
        ->assertRedirect('/');

    expect(InboxFeature::personalOverride($user))->toBeNull();
});

it('requires authentication to change the personal override', function () {
    $this->put(route('central.account.labs.inbox-preview.update'), ['enabled' => true])
        ->assertRedirect(route('login'));
});

it('rejects invalid inbox preview lab settings without saving an override', function () {
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);

    $this->actingAs($superAdmin)
        ->put(route('central.account.labs.inbox-preview.update'), ['enabled' => 'sometimes'])
        ->assertSessionHasErrors('enabled');

    expect(InboxFeature::personalOverride($superAdmin))->toBeNull();
});
