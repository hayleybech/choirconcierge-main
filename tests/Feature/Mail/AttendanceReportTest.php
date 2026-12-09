<?php

namespace Tests\Feature\Mail;

use App\Mail\AttendanceReport;
use App\Models\Attendance;
use App\Models\Enrolment;
use App\Models\Event;
use App\Models\Membership;
use App\Models\VoicePart;
use Tests\TestCase;

class AttendanceReportTest extends TestCase
{
    public function test_it_groups_absent_singers_by_voice_part(): void
    {
        $event = Event::factory()->create([
            'title' => 'Rehearsal',
            'start_date' => now()->addDay()->toDateTimeString(),
        ]);

        $soprano = VoicePart::factory()->create(['title' => 'Soprano']);
        $alto = VoicePart::factory()->create(['title' => 'Alto']);

        $ensemble = $event->ensembles()->first() ?: \App\Models\Ensemble::factory()->create();
        if (! $event->ensembles->contains($ensemble)) {
            $event->ensembles()->attach($ensemble);
        }

        $singer1 = Membership::factory()->create();
        $singer1->user->update(['first_name' => 'Alice', 'last_name' => 'Soprano']);
        Enrolment::factory()->create([
            'membership_id' => $singer1->id,
            'voice_part_id' => $soprano->id,
            'ensemble_id' => $ensemble->id,
        ]);
        Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $singer1->id,
            'response' => 'absent',
            'absent_reason' => 'Sick',
        ]);

        $singer2 = Membership::factory()->create();
        $singer2->user->update(['first_name' => 'Anna', 'last_name' => 'Alto']);
        Enrolment::factory()->create([
            'membership_id' => $singer2->id,
            'voice_part_id' => $alto->id,
            'ensemble_id' => $ensemble->id,
        ]);
        Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $singer2->id,
            'response' => 'absent',
            'absent_reason' => 'Work',
        ]);

        $singer3 = Membership::factory()->create();
        $singer3->user->update(['first_name' => 'Abby', 'last_name' => 'Alto 2']);
        Enrolment::factory()->create([
            'membership_id' => $singer3->id,
            'voice_part_id' => $alto->id,
            'ensemble_id' => $ensemble->id,
        ]);
        Attendance::factory()->create([
            'event_id' => $event->id,
            'membership_id' => $singer3->id,
            'response' => 'late_deemed_absent',
        ]);

        $mailable = new AttendanceReport($event);

        $html = $mailable->render();

        $this->assertStringContainsString('Soprano', $html);
        $this->assertStringContainsString('Alice Soprano', $html);
        $this->assertStringContainsString('Alto', $html);
        $this->assertStringContainsString('Anna Alto', $html);
        $this->assertStringContainsString('Abby Alto 2', $html);

        $this->assertStringContainsString('Absent', $html);
        $this->assertStringContainsString('Sick', $html);
        $this->assertStringContainsString('Work', $html);
        $this->assertStringContainsString('Late (Deemed Absent)', $html);
        $summary = preg_replace('/\s+/', ' ', strip_tags($html)) ?? '';
        $this->assertStringContainsString('Very Late: 1', $summary);

        // Verify order: Alto before Soprano (alphabetical)
        $sopranoPos = strpos($html, 'Soprano');
        $altoPos = strpos($html, 'Alto');
        $this->assertLessThan($sopranoPos, $altoPos, 'Alto should appear before Soprano alphabetically');
    }

    public function test_it_renders_separate_attendance_totals_and_reason_count(): void
    {
        $event = Event::factory()->create([
            'title' => 'Rehearsal',
            'start_date' => now()->addDay()->toDateTimeString(),
        ]);

        $ensemble = $event->ensembles()->first() ?: \App\Models\Ensemble::factory()->create();
        if (! $event->ensembles->contains($ensemble)) {
            $event->ensembles()->attach($ensemble);
        }

        $voicePart = VoicePart::factory()->create(['title' => 'Soprano']);

        collect([
            ['response' => 'present', 'absent_reason' => null],
            ['response' => 'late', 'absent_reason' => 'Traffic'],
            ['response' => 'absent', 'absent_reason' => 'Sick'],
            ['response' => 'absent', 'absent_reason' => null],
            ['response' => 'late_deemed_absent', 'absent_reason' => 'No response'],
        ])->each(function (array $attendance) use ($event, $ensemble, $voicePart): void {
            $membership = Membership::factory()->create();

            Enrolment::factory()->create([
                'membership_id' => $membership->id,
                'voice_part_id' => $voicePart->id,
                'ensemble_id' => $ensemble->id,
            ]);

            Attendance::factory()->create([
                'event_id' => $event->id,
                'membership_id' => $membership->id,
                'response' => $attendance['response'],
                'absent_reason' => $attendance['absent_reason'],
            ]);
        });

        $html = (new AttendanceReport($event))->render();
        $summary = preg_replace('/\s+/', ' ', strip_tags($html)) ?? '';

        $this->assertStringContainsString('Present: 1', $summary);
        $this->assertStringContainsString('Late: 1', $summary);
        $this->assertStringContainsString('Absent: 2', $summary);
        $this->assertStringContainsString('Very Late: 1', $summary);
        $this->assertStringContainsString('3 singers gave a reason for their absence/lateness.', $summary);
        $this->assertStringNotContainsString('Apologies', $summary);
        $this->assertGreaterThan(strpos($html, '</table>'), strpos($html, '3 singers gave a reason for their absence/lateness.'));
        $this->assertStringContainsString('Sick', $html);
        $this->assertStringContainsString('No response', $html);
    }
}
