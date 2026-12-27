<?php

use App\Features\PitchChargeFeature;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Laravel\Pennant\Feature;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->tenancy = false;
});

it('shares the user-scoped pitch charge flag with inertia pages', function () {
    expect(PitchChargeFeature::enabled())->toBeFalse();

    $superAdmin = User::firstWhere('email', 'hayleybech@gmail.com')
        ?? User::factory()->create(['email' => 'hayleybech@gmail.com']);
    $anotherUser = User::factory()->create();
    $this->actingAs($superAdmin);

    $this->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('pitchChargeEnabled', false));

    Feature::for($superAdmin)->activate(PitchChargeFeature::FEATURE);

    $this->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('pitchChargeEnabled', true));

    $this->actingAs($anotherUser)
        ->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('pitchChargeEnabled', false));
});

it('allows every user to opt into pitch charge from the labs tab', function () {
    $user = User::factory()->create();
    $anotherUser = User::factory()->create();
    $this->actingAs($user);

    $this->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('has_active_labs', true)
            ->where('labs.0.key', PitchChargeFeature::FEATURE)
            ->where('labs.0.enabled', false));

    $this->put(route('central.account.labs.pitch-charge.update'), ['enabled' => true])
        ->assertRedirect(route('central.account.edit', ['tab' => 'labs']));

    expect(PitchChargeFeature::enabled($user))->toBeTrue()
        ->and(PitchChargeFeature::enabled($anotherUser))->toBeFalse();

    $this->actingAs($anotherUser)
        ->get(route('central.account.edit'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('has_active_labs', true)
            ->where('labs.0.enabled', false));
});

it('rejects invalid pitch charge lab settings', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->put(route('central.account.labs.pitch-charge.update'), ['enabled' => 'sometimes'])
        ->assertSessionHasErrors('enabled');

    expect(PitchChargeFeature::enabled($user))->toBeFalse();
});
