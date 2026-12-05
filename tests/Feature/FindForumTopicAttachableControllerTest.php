<?php

use App\Models\Event;
use App\Models\Song;
use App\Models\Tenant;
use function Pest\Laravel\actingAs;
use function Pest\Laravel\get;

it('searches songs and events by title', function () {
    actingAs($this->createUserWithRole('User'));
    $song = Song::factory()->create(['title' => 'Winter Song']);
    $event = Event::factory()->create(['title' => 'Winter Concert']);

    get(the_tenant_route('find.forum-topic-attachables', 'Winter'))
        ->assertOk()
        ->assertJsonCount(2)
        ->assertJsonFragment([
            'id' => $song->id,
            'type' => 'song',
            'title' => 'Winter Song',
        ])
        ->assertJsonFragment([
            'id' => $event->id,
            'type' => 'event',
            'title' => 'Winter Concert',
        ]);
});

it('does not return attachables from other tenants', function () {
    actingAs($this->createUserWithRole('User'));
    $currentTenant = tenant();
    $otherTenant = Tenant::factory()->create(['id' => 'other-attachable-tenant']);

    tenancy()->initialize($otherTenant);
    Event::factory()->create(['title' => 'Winter Concert']);
    tenancy()->initialize($currentTenant);

    get(the_tenant_route('find.forum-topic-attachables', 'Winter'))
        ->assertOk()
        ->assertExactJson([]);
});
