<?php

use App\Enums\SingerStatus;
use App\Models\Ensemble;
use App\Models\Membership;
use App\Models\Role;
use App\Models\VoicePart;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function memberTargetingManager(array $abilities): Membership
{
    $role = Role::create([
        'name' => 'Member targeting manager ' . fake()->unique()->word(),
        'abilities' => $abilities,
    ]);
    $membership = Membership::factory()->create();
    $membership->roles()->attach($role);

    return $membership;
}

test('member preview returns the union of targets narrowed by the selected ensemble', function () {
    $manager = memberTargetingManager(['mailing_lists_create']);
    $ensemble = Ensemble::factory()->create();
    $otherEnsemble = Ensemble::factory()->create();
    $role = Role::create(['name' => 'Recipient role', 'abilities' => []]);
    $voicePart = VoicePart::factory()->create();
    $directTarget = Membership::factory()->create();
    $roleTarget = Membership::factory()->create();
    $voicePartTarget = Membership::factory()->create();
    $outsideEnsemble = Membership::factory()->create();
    $unmatchedMember = Membership::factory()->create();

    $roleTarget->roles()->attach($role);
    $outsideEnsemble->roles()->attach($role);
    $directTarget->enrolments()->create([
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
    $unmatchedMember->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);

    $response = $this->actingAs($manager->user)
        ->postJson(the_tenant_route('member-targeting.preview'), [
            'audience_type' => 'mailing_list_recipients',
            'singer_ids' => [$directTarget->user_id],
            'role_ids' => [$role->id],
            'voice_part_ids' => [$voicePart->id],
            'ensemble_ids' => [$ensemble->id],
        ]);

    $response->assertSuccessful()
        ->assertJsonCount(3)
        ->assertJsonFragment(['id' => $directTarget->user_id, 'name' => $directTarget->user->name])
        ->assertJsonFragment(['id' => $roleTarget->user_id, 'name' => $roleTarget->user->name])
        ->assertJsonFragment(['id' => $voicePartTarget->user_id, 'name' => $voicePartTarget->user->name]);

    expect(collect($response->json())->pluck('id'))
        ->not->toContain($outsideEnsemble->user_id)
        ->not->toContain($unmatchedMember->user_id);
});

test('folder preview includes members selected by a non-active singer status', function () {
    $manager = memberTargetingManager(['folders_create']);
    $inactiveMember = Membership::factory()->create();
    $inactiveMember->statuses()->create(['status' => SingerStatus::INACTIVE_MEMBERS->value]);
    $activeMember = Membership::factory()->create();

    $response = $this->actingAs($manager->user)
        ->postJson(the_tenant_route('member-targeting.preview'), [
            'audience_type' => 'folder_viewers',
            'singer_statuses' => [SingerStatus::INACTIVE_MEMBERS->value],
        ]);

    $response->assertSuccessful()
        ->assertJsonCount(1)
        ->assertJsonFragment(['id' => $inactiveMember->user_id, 'name' => $inactiveMember->user->name]);

    expect(collect($response->json())->pluck('id'))->not->toContain($activeMember->user_id);
});

test('folder preview falls back to members with the folder ability when targets are empty', function () {
    $manager = memberTargetingManager(['folders_create']);
    $eligibleMember = memberTargetingManager(['folders_view']);
    $ineligibleMember = memberTargetingManager(['songs_view']);
    $adminMember = Role::query()->where('name', 'Admin')->firstOrFail()->members()->firstOrFail();

    $response = $this->actingAs($manager->user)
        ->postJson(the_tenant_route('member-targeting.preview'), [
            'audience_type' => 'folder_viewers',
        ]);

    $response->assertSuccessful()
        ->assertJsonCount(2)
        ->assertJsonFragment(['id' => $eligibleMember->user_id, 'name' => $eligibleMember->user->name])
        ->assertJsonFragment(['id' => $adminMember->user_id, 'name' => $adminMember->user->name]);

    expect(collect($response->json())->pluck('id')->all())
        ->toEqualCanonicalizing([$eligibleMember->user_id, $adminMember->user_id]);
});

test('mailing list preview is empty when no member targets are selected', function () {
    $manager = memberTargetingManager(['mailing_lists_create']);
    Membership::factory()->create();

    $response = $this->actingAs($manager->user)
        ->postJson(the_tenant_route('member-targeting.preview'), [
            'audience_type' => 'mailing_list_recipients',
        ]);

    $response->assertSuccessful()->assertJsonCount(0);
});

test('poll, event, and song previews include active members when no targets are selected', function () {
    $manager = memberTargetingManager(['polls_create', 'events_create', 'songs_create']);
    $activeMember = Membership::factory()->create();
    $inactiveMember = Membership::factory()->create();
    $inactiveMember->statuses()->create(['status' => SingerStatus::ARCHIVED_MEMBERS->value]);

    foreach (['poll_members', 'event_members', 'song_members'] as $audienceType) {
        $response = $this->actingAs($manager->user)
            ->postJson(the_tenant_route('member-targeting.preview'), ['audience_type' => $audienceType]);

        $response->assertSuccessful()
            ->assertJsonFragment(['id' => $manager->user_id, 'name' => $manager->user->name])
            ->assertJsonFragment(['id' => $activeMember->user_id, 'name' => $activeMember->user->name]);

        expect(collect($response->json())->pluck('id'))->not->toContain($inactiveMember->user_id);
    }
});

test('members without folder or mailing list management access cannot preview targets', function () {
    $membership = Membership::factory()->create();

    $this->actingAs($membership->user)
        ->postJson(the_tenant_route('member-targeting.preview'), [
            'audience_type' => 'mailing_list_recipients',
        ])
        ->assertForbidden();
});
