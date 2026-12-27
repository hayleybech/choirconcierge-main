<?php

namespace Tests\Feature\Http\Controllers;

use App\Models\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use Tests\TestCase;

/**
 * @see \App\Http\Controllers\ICalController
 */
class ICalControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_index_returns_an_ical_feed(): void
    {
        $this->travelTo('2026-12-24 12:00:00');
        $this->actingAs($this->createUserWithRole('Events Team'));

        $events = Event::factory()
            ->count(10)
            ->create();

        $response = $this->get(the_tenant_route('events.feed'));

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/calendar; charset=utf-8');
        $response->assertHeader('Content-Disposition', 'attachment; filename="events-calendar.ics"');
        $response->assertHeader('charset', 'utf-8');
        $response->assertSeeText(['BEGIN:VCALENDAR', 'BEGIN:VEVENT']);
    }
}
