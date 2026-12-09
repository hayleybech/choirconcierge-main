<?php
namespace Tests\Feature;

use App\Mail\AttendanceReport;
use App\Models\Attendance;
use App\Models\Event;
use Illuminate\Support\Facades\Mail;
use function Pest\Laravel\artisan;

it('sends test attendance report email', function () {
    Mail::fake();

    // 1. Setup tenant and event
    $event = Event::factory()->create([
        'title' => 'Test Event Report',
    ]);

    $testEmail = 'tester@example.com';

    // 2. Run the command
    // We end tenancy before because the command expects to find the event and then initialize its own tenancy
    tenancy()->end();

    artisan('attendance:send-test-report', [
        'event' => $event->id,
        'email' => $testEmail,
    ])
        ->expectsOutput("Attendance report for event 'Test Event Report' sent to {$testEmail}.")
        ->assertSuccessful();

    // 3. Assertions
    Mail::assertSent(AttendanceReport::class, function ($mail) use ($testEmail, $event) {
        return $mail->hasTo($testEmail) &&
               $mail->event->id === $event->id;
    });
});

it('sends a sample report when no event is specified', function () {
    Mail::fake();

    $testEmail = 'tester@example.com';
    $eventCount = Event::query()->count();
    $attendanceCount = Attendance::query()->count();

    artisan('attendance:send-test-report', [
        'event' => $testEmail,
    ])
        ->expectsOutput("Attendance report preview sent to {$testEmail}.")
        ->assertSuccessful();

    expect(Event::query()->count())->toBe($eventCount);
    expect(Attendance::query()->count())->toBe($attendanceCount);

    Mail::assertSent(AttendanceReport::class, function (AttendanceReport $mail) use ($testEmail): bool {
        $html = $mail->render();
        $summary = preg_replace('/\s+/', ' ', strip_tags($html)) ?? '';

        expect($mail->hasTo($testEmail))->toBeTrue();
        expect($mail->event->exists)->toBeFalse();
        expect($summary)->toContain('Present (includes Late): 2');
        expect($summary)->toContain('Late (subset of Present): 1');
        expect($summary)->toContain('Absent (includes Very Late): 4');
        expect($summary)->toContain('Very Late (subset of Absent): 2');
        expect($summary)->toContain('Apologies (with a reason; subset of Absent, not an additional status): 2');
        expect($html)->toContain('Absent Singers');
        expect($html)->toContain('Harmony Choir');
        expect($html)->toContain('Chamber Voices');
        expect($html)->toContain('Alex Morgan');
        expect($html)->toContain('Jamie Chen');
        expect($html)->toContain('Casey Rivera');
        expect($html)->toContain('Taylor Quinn');
        expect($html)->toContain('Late (Deemed Absent)');
        expect($html)->toContain('Sick');
        expect($html)->toContain('Train delay');

        return true;
    });
});

it('requires an email address when no event is specified', function () {
    artisan('attendance:send-test-report')
        ->expectsOutput('Provide an email address, optionally preceded by an event ID.')
        ->assertExitCode(1);
});
