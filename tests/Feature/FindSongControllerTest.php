<?php

use App\Models\Song;
use function Pest\Laravel\actingAs;
use function Pest\Laravel\get;

it('can search for songs by title', function () {
    actingAs($this->createUserWithRole('User'));

    Song::factory()->create([
        'title' => 'A few words'
    ]);

    get(the_tenant_route('find.songs', 'few'))
        ->assertSessionHasNoErrors()
        ->assertJson([
            ['name' => 'A few words'],
        ]);
});

it('does not expose songs targeted to another member in search results', function () {
    $viewer = $this->createUserWithRole('User');
    $targetedMember = $this->createUserWithRole('User');
    $song = Song::factory()->create(['title' => 'Restricted target song']);
    $song->syncMemberTargets(['member_singer_ids' => [$targetedMember->id]]);

    actingAs($viewer);

    get(the_tenant_route('find.songs', 'Restricted'))
        ->assertSessionHasNoErrors()
        ->assertJsonMissing(['name' => 'Restricted target song']);
});
