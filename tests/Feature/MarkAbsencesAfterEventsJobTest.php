<?php

namespace Tests\Feature;

use App\Enums\SingerStatus;
use App\Jobs\MarkAbsencesAfterEvents;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\Membership;
use App\Models\Role;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use function Pest\Laravel\assertDatabaseHas;

it('marks absences', function () {
    Mail::fake();

    // 1. Setup tenant and authorized user
    // Note: TestCase already creates a 'phpunit' tenant and initializes it.
    $role = Role::factory()->create([
        'name' => 'Attendance Manager',
        'abilities' => ['attendances_view'],
    ]);
    $manager = Membership::factory()->create();
    $manager->roles()->attach($role);

    // 2. Create an event that ended recently (within the last hour)
    // The job looks for events between now - 1.5h and now (UTC).
    // We must pass the date as it would appear in the tenant's timezone
    // so that the model's setter correctly converts it back to the intended UTC.
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant(now()->subHours(2))->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant(now()->subMinutes(45))->toDateTimeString(),
        'title' => 'Test Rehearsal',
    ]);

    // 3. Create attendances
    // At least one attendance must be marked (!= unknown) for the job to target this event
    $singer1 = Membership::factory()->create();
    Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => $singer1->id,
        'response' => 'present',
    ]);

    // This one is unknown and should be marked 'absent'
    $singer2 = Membership::factory()->create();
    $attendance2 = Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => $singer2->id,
        'response' => 'unknown',
    ]);

    // 4. Run the job
    // We need to make sure tenancy is NOT initialized when we run the job, 
    // because the job iterates over all events and initializes tenancy per tenant.
    // But since we are in a test, let's see what happens.
    tenancy()->end(); 
    
    (new MarkAbsencesAfterEvents())->handle();

    // 5. Assertions
    assertDatabaseHas('attendances', [
        'id' => $attendance2->id,
        'response' => 'absent',
        'source' => 'after-event',
    ]);

    Mail::assertNothingSent();
});

it('materializes invitations for an ended event before checking attendance responses', function () {
    $member = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, now()->subDay()->toDateTimeString()]]);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant(now()->subHours(2))->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant(now()->subMinutes(45))->toDateTimeString(),
    ]);

    tenancy()->end();
    (new MarkAbsencesAfterEvents())->handle();

    expect($event->fresh()->invitations_locked_at)->not->toBeNull();
    assertDatabaseHas('attendances', [
        'event_id' => $event->id,
        'membership_id' => $member->id,
        'response' => 'unknown',
    ]);
});

it('rolls back invitation locking when absence classification fails', function () {
    $member = $this->createMembershipWithStatusHistory([[SingerStatus::MEMBERS, now()->subDay()->toDateTimeString()]]);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant(now()->subHours(2))->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant(now()->subMinutes(45))->toDateTimeString(),
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'membership_id' => Membership::factory()->create()->id,
        'response' => 'present',
    ]);
    $failureArmed = true;

    DB::listen(function (QueryExecuted $query) use (&$failureArmed): void {
        $sql = strtolower(ltrim($query->sql));

        if ($failureArmed && str_starts_with($sql, 'update') && str_contains($sql, 'attendances')) {
            $failureArmed = false;

            throw new \RuntimeException('Simulated absence classification failure.');
        }
    });

    tenancy()->end();

    expect(fn () => (new MarkAbsencesAfterEvents())->handle())
        ->toThrow(\RuntimeException::class, 'Simulated absence classification failure.');

    expect(tenancy()->initialized)->toBeFalse();
    expect($event->fresh()->invitations_locked_at)->toBeNull();
    expect(Attendance::query()
        ->where('event_id', $event->id)
        ->where('membership_id', $member->id)
        ->exists())->toBeFalse();
});

it('marks absences across multiple tenants', function () {
    Mail::fake();

    // 1. Setup Tenant 1
    $tenant1 = \App\Models\Tenant::factory()->create();
    tenancy()->initialize($tenant1);
    
    $role1 = Role::factory()->create(['abilities' => ['attendances_view']]);
    $manager1 = Membership::factory()->create();
    $manager1->roles()->attach($role1);
    
    $event1 = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant(now()->subHours(2))->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant(now()->subMinutes(45))->toDateTimeString(),
    ]);
    
    $membership1 = Membership::factory()->create();
    Attendance::factory()->create([
        'event_id' => $event1->id,
        'membership_id' => $membership1->id,
        'response' => 'present',
    ]);
    
    $membership2 = Membership::factory()->create();
    $attendance1 = Attendance::factory()->create([
        'event_id' => $event1->id,
        'membership_id' => $membership2->id,
        'response' => 'unknown',
    ]);
    
    tenancy()->end();

    // 2. Setup Tenant 2
    $tenant2 = \App\Models\Tenant::factory()->create();
    tenancy()->initialize($tenant2);
    
    $role2 = Role::factory()->create(['abilities' => ['attendances_view']]);
    $manager2 = Membership::factory()->create();
    $manager2->roles()->attach($role2);
    
    $event2 = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant(now()->subHours(2))->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant(now()->subMinutes(45))->toDateTimeString(),
    ]);
    
    $membership3 = Membership::factory()->create();
    Attendance::factory()->create([
        'event_id' => $event2->id,
        'membership_id' => $membership3->id,
        'response' => 'present',
    ]);
    
    $membership4 = Membership::factory()->create();
    $attendance2 = Attendance::factory()->create([
        'event_id' => $event2->id,
        'membership_id' => $membership4->id,
        'response' => 'unknown',
    ]);
    
    tenancy()->end();

    // 3. Run the job
    (new MarkAbsencesAfterEvents())->handle();

    // 4. Assertions for Tenant 1
    tenancy()->initialize($tenant1);
    assertDatabaseHas('attendances', [
        'id' => $attendance1->id,
        'response' => 'absent',
        'source' => 'after-event',
    ]);
    tenancy()->end();

    // 5. Assertions for Tenant 2
    tenancy()->initialize($tenant2);
    assertDatabaseHas('attendances', [
        'id' => $attendance2->id,
        'response' => 'absent',
        'source' => 'after-event',
    ]);
    tenancy()->end();

    Mail::assertNothingSent();
});

it('locks post-event invitations from event-start targeting without a reliable response', function () {
    $startDate = now()->subHours(2);
    $endDate = now()->subMinutes(45);
    $eligibleMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $startDate->copy()->subHour()->toDateTimeString()],
    ]);
    $lateMembership = $this->createMembershipWithStatusHistory([
        [SingerStatus::MEMBERS, $startDate->copy()->addMinute()->toDateTimeString()],
    ]);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($startDate)->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant($endDate)->toDateTimeString(),
    ]);

    tenancy()->end();
    (new MarkAbsencesAfterEvents())->handle();

    assertDatabaseHas('attendances', [
        'event_id' => $event->id,
        'membership_id' => $eligibleMembership->id,
        'response' => 'unknown',
    ]);
    expect(Attendance::query()->where('event_id', $event->id)->where('membership_id', $lateMembership->id)->exists())->toBeFalse()
        ->and(DB::table('events')->where('id', $event->id)->value('invitations_locked_at'))->not->toBeNull();
});

it('preserves recorded responses and marks only unknown invitations absent on reruns', function () {
    $startDate = now()->subHours(2);
    $endDate = now()->subMinutes(45);
    $event = Event::factory()->create([
        'start_date' => tz_from_utc_to_tenant($startDate)->toDateTimeString(),
        'end_date' => tz_from_utc_to_tenant($endDate)->toDateTimeString(),
    ]);
    $attendances = collect([
        ['response' => 'present', 'source' => 'qr-code'],
        ['response' => 'late', 'source' => 'kiosk'],
        ['response' => 'late_deemed_absent', 'source' => 'manual'],
        ['response' => 'absent', 'source' => 'manual'],
        ['response' => 'unknown', 'source' => ''],
    ])->map(function (array $attendance) use ($event, $startDate): Attendance {
        $membership = $this->createMembershipWithStatusHistory([
            [SingerStatus::MEMBERS, $startDate->copy()->subHour()->toDateTimeString()],
        ]);

        return Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $membership->id,
            ...$attendance,
        ]);
    });

    tenancy()->end();
    (new MarkAbsencesAfterEvents())->handle();
    (new MarkAbsencesAfterEvents())->handle();

    expect(Attendance::query()->where('event_id', $event->id)->count())->toBe(5);
    assertDatabaseHas('attendances', [
        'id' => $attendances->last()->id,
        'response' => 'absent',
        'source' => 'after-event',
    ]);
    expect($attendances->take(4)->map(fn (Attendance $attendance) => $attendance->fresh()->response)->all())
        ->toBe(['present', 'late', 'late_deemed_absent', 'absent']);
});
