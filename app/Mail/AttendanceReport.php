<?php

namespace App\Mail;

use App\Enums\EmailCategory;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\Membership;
use App\Models\User;
use App\Models\VoicePart;
use App\Services\EmailPreferenceLinks;
use Illuminate\Bus\Queueable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Collection;

class AttendanceReport extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     */
    public function __construct(
        public Event $event,
        public ?User $recipient = null,
        private ?Collection $previewMemberships = null,
    ) {
        //
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address($this->event->tenant->mail_from_address, $this->event->tenant->mail_from_name),
            subject: 'Attendance Report: ' . $this->event->title,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        $absent_singers = $this->previewMemberships === null
            ? $this->event->considered_memberships()
                ->whereHas('attendances', function (Builder $query) {
                    $query->where('event_id', $this->event->id)
                        ->whereIn('response', ['absent', 'late_deemed_absent']);
                })
                ->with(['user', 'enrolments.voice_part', 'enrolments.ensemble', 'attendances' => function ($query) {
                    $query->where('event_id', $this->event->id);
                }])
                ->get()
            : $this->previewMemberships->filter(fn (Membership $membership): bool => $membership->attendances
                ->contains(fn (Attendance $attendance): bool => $this->isAbsentResponse($attendance->response)));

        $ensembleIds = $this->event->ensembles->pluck('id');
        $grouped = collect();

        foreach ($absent_singers as $membership) {
            $relevantEnrolments = $membership->enrolments->filter(function ($enrolment) use ($ensembleIds) {
                return $ensembleIds->contains($enrolment->ensemble_id);
            });

            if ($relevantEnrolments->isEmpty()) {
                $ensembleName = 'No Ensemble';
                // Try to find ANY voice part from their enrolments, or default to 'No Part'
                $voicePart = $membership->enrolments->firstWhere('voice_part_id', '!==', null)?->voice_part 
                    ?? $membership->enrolments->first()?->voice_part 
                    ?? VoicePart::getNullVoicePart();

                if (! $grouped->has($ensembleName)) {
                    $grouped->put($ensembleName, collect());
                }

                if (! $grouped->get($ensembleName)->has($voicePart->title)) {
                    $grouped->get($ensembleName)->put($voicePart->title, [
                        'voice_part' => $voicePart,
                        'singers' => collect(),
                    ]);
                }

                $grouped->get($ensembleName)->get($voicePart->title)['singers']->push($membership);
                continue;
            }

            foreach ($relevantEnrolments as $enrolment) {
                $ensembleName = $enrolment->ensemble->name;
                $voicePart = $enrolment->voice_part ?? VoicePart::getNullVoicePart();

                if (! $grouped->has($ensembleName)) {
                    $grouped->put($ensembleName, collect());
                }

                if (! $grouped->get($ensembleName)->has($voicePart->title)) {
                    $grouped->get($ensembleName)->put($voicePart->title, [
                        'voice_part' => $voicePart,
                        'singers' => collect(),
                    ]);
                }

                $grouped->get($ensembleName)->get($voicePart->title)['singers']->push($membership);
            }
        }

        // Sort ensembles and voice parts
        $grouped = $grouped->sortKeys()->map(function ($voiceParts) {
            return $voiceParts->sortKeys(SORT_NATURAL | SORT_FLAG_CASE);
        });

        $previewAttendances = $this->previewMemberships?->flatMap(fn (Membership $membership): Collection => $membership->attendances);
        $lateCount = $previewAttendances?->where('response', 'late')->count()
            ?? $this->event->singers_attendance('late')->count();
        $veryLateCount = $previewAttendances?->where('response', 'late_deemed_absent')->count()
            ?? $this->event->singers_attendance('late_deemed_absent')->count();
        $presentCount = $previewAttendances?->where('response', 'present')->count()
            ?? $this->event->singers_attendance('present')->count();
        $absentCount = $previewAttendances?->where('response', 'absent')->count()
            ?? $this->event->singers_attendance('absent')->count();
        $reasonsGivenCount = $previewAttendances !== null
            ? $previewAttendances
                ->filter(fn (Attendance $attendance): bool => $this->isAbsenceOrLatenessResponse($attendance->response)
                    && filled($attendance->absent_reason))
                ->count()
            : $this->event->considered_memberships()
                ->whereHas('attendances', function (Builder $query) {
                    $query->where('event_id', $this->event->id)
                        ->whereIn('response', ['absent', 'late', 'late_deemed_absent'])
                        ->whereNotNull('absent_reason')
                        ->where('absent_reason', '!=', '');
                })
                ->count();

        $attendanceSummary = [
            'present' => $presentCount,
            'late' => $lateCount,
            'absent' => $absentCount,
            'very_late' => $veryLateCount,
            'reasons_given' => $reasonsGivenCount,
        ];

        $emailPreferenceLinks = $this->recipient !== null
            ? app(EmailPreferenceLinks::class)->make($this->recipient, EmailCategory::ATTENDANCE_REPORTS)
            : null;

        return new Content(
            markdown: 'emails.attendance-report',
            with: [
                'url' => route('events.attendances.index', ['event' => $this->event, 'tenant' => $this->event->tenant->id]),
                'absent_singers' => $grouped,
                'attendance_summary' => $attendanceSummary,
                'show_ensembles' => $this->event->ensembles->count() > 1,
                'emailPreferenceLinks' => $emailPreferenceLinks,
            ],
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, \Illuminate\Mail\Mailables\Attachment>
     */
    public function attachments(): array
    {
        return [];
    }

    private function isAbsentResponse(string $response): bool
    {
        return in_array($response, ['absent', 'late_deemed_absent'], true);
    }

    private function isAbsenceOrLatenessResponse(string $response): bool
    {
        return in_array($response, ['absent', 'late', 'late_deemed_absent'], true);
    }
}
