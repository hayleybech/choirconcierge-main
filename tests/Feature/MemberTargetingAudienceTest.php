<?php

use App\Enums\SingerStatus;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\Membership;
use App\Models\Poll;
use App\Models\Role;
use App\Models\Song;
use App\Models\User;
use App\Models\VoicePart;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('poll visibility matches selected singers and limits empty target audiences to active members', function () {
    $targetedMember = Membership::factory()->create();
    $untargetedMember = Membership::factory()->create();
    $inactiveMember = Membership::factory()->create();
    $inactiveMember->statuses()->create(['status' => SingerStatus::ARCHIVED_MEMBERS->value]);
    $targetedPoll = Poll::factory()->create();
    $targetedPoll->syncMemberTargets(['member_singer_ids' => [$targetedMember->user_id]]);
    $untargetedPoll = Poll::factory()->create();
    $untargetedEvent = Event::factory()->create();

    expect($targetedPoll->isVisibleTo($targetedMember->user))->toBeTrue()
        ->and($targetedPoll->isVisibleTo($untargetedMember->user))->toBeFalse()
        ->and($untargetedPoll->isVisibleTo($untargetedMember->user))->toBeTrue()
        ->and($untargetedPoll->isVisibleTo(User::findOrFail($inactiveMember->user_id)))->toBeFalse()
        ->and($untargetedEvent->isVisibleTo(User::findOrFail($inactiveMember->user_id)))->toBeFalse();
});

test('event membership scope intersects selected singers with the ensemble filter', function () {
    $ensemble = Ensemble::factory()->create();
    $otherEnsemble = Ensemble::factory()->create();
    $targetedMember = Membership::factory()->create();
    $targetedMemberOutsideEnsemble = Membership::factory()->create();
    $untargetedMember = Membership::factory()->create();
    $targetedMember->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $targetedMemberOutsideEnsemble->enrolments()->create([
        'ensemble_id' => $otherEnsemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $untargetedMember->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => VoicePart::factory()->create()->id,
    ]);
    $event = Event::factory()->create();
    $event->syncTargetingToRepeats([$ensemble->id], [
        'member_singer_ids' => [$targetedMember->user_id, $targetedMemberOutsideEnsemble->user_id],
    ]);

    expect(Membership::forEvent($event)->whereKey($targetedMember->id)->exists())->toBeTrue()
        ->and(Membership::forEvent($event)->whereKey($targetedMemberOutsideEnsemble->id)->exists())->toBeFalse()
        ->and(Membership::forEvent($event)->whereKey($untargetedMember->id)->exists())->toBeFalse();
});

test('event role targets apply to active members', function () {
    $role = Role::create(['name' => 'Event audience role', 'abilities' => []]);
    $activeMember = Membership::factory()->create();
    $inactiveMember = Membership::factory()->create();
    $activeMember->roles()->attach($role);
    $inactiveMember->roles()->attach($role);
    $inactiveMember->statuses()->create(['status' => SingerStatus::ARCHIVED_MEMBERS->value]);
    $roleTargetedEvent = Event::factory()->create();
    $roleTargetedEvent->syncMemberTargets(['member_role_ids' => [$role->id]]);

    expect(Membership::forEvent($roleTargetedEvent)->whereKey($activeMember->id)->exists())->toBeTrue()
        ->and(Membership::forEvent($roleTargetedEvent)->whereKey($inactiveMember->id)->exists())->toBeFalse();
});

test('poll and event audiences ignore singer status targets', function () {
    $activeMember = Membership::factory()->create();
    $inactiveMember = Membership::factory()->create();
    $inactiveMember->statuses()->create(['status' => SingerStatus::ARCHIVED_MEMBERS->value]);
    $legacyStatusTarget = [
        'memberable_type' => SingerStatus::class,
        'memberable_id' => SingerStatus::ARCHIVED_MEMBERS->value,
    ];
    $poll = Poll::factory()->create();
    $poll->memberTargets()->create($legacyStatusTarget);
    $event = Event::factory()->create();
    $event->memberTargets()->create($legacyStatusTarget);

    expect($poll->memberTargetSelectionValues()['member_singer_statuses'])->toBe([])
        ->and($poll->isVisibleTo($activeMember->user))->toBeTrue()
        ->and($poll->isVisibleTo($inactiveMember->user))->toBeFalse()
        ->and($event->memberTargetSelectionValues()['member_singer_statuses'])->toBe([])
        ->and($event->relevant_memberships()->whereKey($activeMember->id)->exists())->toBeTrue()
        ->and($event->relevant_memberships()->whereKey($inactiveMember->id)->exists())->toBeFalse();
});

test('song targeting matches selected singers, roles, voice parts, and singer statuses', function () {
    $targetedSinger = Membership::factory()->create();
    $roleTarget = Membership::factory()->create();
    $voicePartTarget = Membership::factory()->create();
    $unmatchedSinger = Membership::factory()->create();
    $archivedMember = Membership::factory()->create();
    $archivedMember->statuses()->create(['status' => SingerStatus::ARCHIVED_MEMBERS->value]);
    $role = Role::create(['name' => 'Song audience role', 'abilities' => []]);
    $voicePart = VoicePart::factory()->create();
    $ensemble = Ensemble::factory()->create();
    $roleTarget->roles()->attach($role);
    $voicePartTarget->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => $voicePart->id,
    ]);
    $song = Song::factory()->create();
    $song->syncMemberTargets([
        'member_singer_ids' => [$targetedSinger->user_id],
        'member_role_ids' => [$role->id],
        'member_voice_part_ids' => [$voicePart->id],
        'member_singer_statuses' => [SingerStatus::ARCHIVED_MEMBERS->value],
    ]);

    expect($song->isTargetedToMembership($targetedSinger))->toBeTrue()
        ->and($song->isTargetedToMembership($roleTarget))->toBeTrue()
        ->and($song->isTargetedToMembership($voicePartTarget))->toBeTrue()
        ->and($song->isTargetedToMembership($unmatchedSinger))->toBeFalse()
        ->and($song->isTargetedToMembership($archivedMember))->toBeTrue()
        ->and($song->memberTargetSelectionValues()['member_singer_statuses'])->toBe([SingerStatus::ARCHIVED_MEMBERS->value]);
});

test('ensemble-filtered audiences exclude inactive members from visibility and event RSVPs', function () {
    $ensemble = Ensemble::factory()->create();
    $voicePart = VoicePart::factory()->create();
    $inactiveMember = Membership::factory()->create();
    $inactiveMember->statuses()->create(['status' => SingerStatus::ARCHIVED_MEMBERS->value]);
    $inactiveUser = User::findOrFail($inactiveMember->user_id);
    $inactiveMember->enrolments()->create([
        'ensemble_id' => $ensemble->id,
        'voice_part_id' => $voicePart->id,
    ]);
    $event = Event::factory()->create();
    $event->syncTargetingToRepeats([$ensemble->id], ['member_singer_ids' => [$inactiveMember->user_id]]);
    $poll = Poll::factory()->create();
    $poll->ensembles()->attach($ensemble);
    $poll->syncMemberTargets(['member_singer_ids' => [$inactiveMember->user_id]]);

    expect($event->isVisibleTo($inactiveUser))->toBeFalse()
        ->and($poll->isVisibleTo($inactiveUser))->toBeFalse()
        ->and(Membership::eligibleForEvent($event)->whereKey($inactiveMember->id)->exists())->toBeFalse();
});
