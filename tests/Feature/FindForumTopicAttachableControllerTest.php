<?php

use App\Features\ForumFeature;
use App\Models\Event;
use App\Models\EventType;
use App\Models\Song;
use App\Models\SongCategory;
use App\Models\SongStatus;
use App\Models\Tenant;
use function Pest\Laravel\actingAs;
use function Pest\Laravel\get;

beforeEach(function (): void {
    ForumFeature::setTenantEnabled(tenant(), true);
});

it('searches songs and events by title', function () {
    actingAs($this->createUserWithRole('User'));
    $songStatus = SongStatus::where('title', 'Active')->firstOrFail();
    $songCategory = SongCategory::create(['title' => 'Seasonal']);
    $song = Song::factory()->create([
        'title' => 'Winter Song',
        'status_id' => $songStatus->id,
    ]);
    $song->categories()->attach($songCategory);

    $eventType = EventType::where('title', 'Rehearsal')->firstOrFail();
    $event = Event::factory()->create([
        'title' => 'Winter Concert',
        'type_id' => $eventType->id,
        'start_date' => '2026-10-28 19:30:00',
    ]);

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
            'start_date' => $event->start_date->toIso8601String(),
            'event_type' => $eventType->title,
        ])
        ->assertJsonFragment([
            'id' => $song->id,
            'type' => 'song',
            'title' => 'Winter Song',
            'status' => $songStatus->title,
            'categories' => [$songCategory->title],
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
