<?php

use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->tenancy = false;
});

test('central tenants index includes tenant stats for super admins', function () {
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);

    $this->actingAs($superAdmin);

    $this->get(route('central.tenants.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Central/Tenants/Index')
            ->has('tenantStats.activeTenants')
            ->has('tenantStats.tenantsOnTrial')
            ->has('tenantStats.tenantsTrialExpired')
            ->has('tenantStats.activeMembers')
            ->has('tenantStats.trialConversionRate')
            ->has('tenantStats.medianRetentionTime'));
});

test('central tenants index includes setup status for the Open action', function () {
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);
    $this->actingAs($superAdmin);

    $creator = User::factory()->create();
    $readyTenant = Tenant::withoutEvents(fn () => Tenant::factory()->create([
        'id' => 'a-ready-tenant',
        'created_by' => $creator->id,
        'timezone' => 'UTC',
    ]));
    $readyAdminRole = Role::factory()->create(['tenant_id' => $readyTenant->id, 'name' => 'Admin']);
    $readyTenant->members()->create(['user_id' => $creator->id])->roles()->attach($readyAdminRole);
    $legacyTenant = Tenant::withoutEvents(fn () => Tenant::factory()->create([
        'id' => 'b-legacy-ready-tenant',
        'created_by' => null,
        'timezone' => 'UTC',
    ]));
    $legacyAdminRole = Role::factory()->create(['tenant_id' => $legacyTenant->id, 'name' => 'Admin']);
    $legacyTenant->members()->create(['user_id' => $creator->id])->roles()->attach($legacyAdminRole);
    $pendingTenant = Tenant::withoutEvents(fn () => Tenant::factory()->create([
        'id' => 'z-pending-tenant',
        'created_by' => $creator->id,
        'timezone' => 'UTC',
    ]));
    $pendingTenant->members()->create(['user_id' => $creator->id]);
    expect($readyTenant->created_by)->toBe($creator->id)
        ->and($readyTenant->setup_done)->toBeTrue()
        ->and($legacyTenant->setup_done)->toBeTrue()
        ->and($pendingTenant->setup_done)->toBeFalse();

    $this->get(route('central.tenants.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Central/Tenants/Index')
            ->where('tenants', fn ($tenants): bool => collect($tenants)
                ->keyBy('id')
                ->only(['a-ready-tenant', 'b-legacy-ready-tenant', 'z-pending-tenant'])
                ->map(fn (array $tenant) => $tenant['setup_done'])
                ->all() === [
                    'a-ready-tenant' => true,
                    'b-legacy-ready-tenant' => true,
                    'z-pending-tenant' => false,
                ]));

    $this->get(route('central.tenants.show', ['tenant' => $legacyTenant]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Central/Tenants/Show')
            ->where('tenant.setup_done', true));
});

test('inactive billing status includes ended tenants without a gratis value', function () {
    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);
    $this->actingAs($superAdmin);

    $tenant = Tenant::factory()->create([
        'id' => 'inactive-example',
        'timezone' => 'Australia/Perth',
    ]);
    $tenant->customer()->update(['trial_ends_at' => null]);
    $tenant->subscriptions()->create([
        'name' => 'default',
        'paddle_id' => 12345,
        'paddle_status' => 'deleted',
        'paddle_plan' => 845528,
        'quantity' => 1,
        'trial_ends_at' => null,
        'ends_at' => '2025-07-07 08:45:07',
    ]);
    $gratisTenant = Tenant::factory()->create([
        'id' => 'gratis-example',
        'timezone' => 'Australia/Perth',
        'has_gratis' => true,
    ]);
    $gratisTenant->customer()->update(['trial_ends_at' => null]);
    expect($gratisTenant->fresh()->has_gratis)->toBeTrue();
    $this->get(route('central.tenants.index', ['filter' => ['billing_status' => 'inactive']]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Central/Tenants/Index')
            ->has('tenants', 1)
            ->where('tenants.0.id', $tenant->id));
});
