<?php

namespace App\Http\Controllers;

use App\Enums\SingerStatus;
use App\Models\Attendance;
use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\Membership;
use App\Models\VoicePart;
use App\Traits\HasSingerSorts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class AttendanceController extends Controller
{
    use HasSingerSorts;

    public function index(Event $event, Request $request): Response
    {
        $this->authorize('viewAny', Attendance::class);

        $event->createMissingAttendanceRecords();

        $attendanceSort = AllowedSort::callback('attendance-response', function (Builder $query, bool $descending) use ($event) {
            $direction = $descending ? 'DESC' : 'ASC';
            $query->select('memberships.*')
                ->selectSub(
                    Attendance::query()
                        ->select('response')
                        ->whereColumn('membership_id', 'memberships.id')
                        ->where('event_id', $event->id)
                        ->limit(1),
                    'attendance_response'
                )
                ->orderByRaw("CASE
                    WHEN attendance_response = 'present' THEN 1
                    WHEN attendance_response = 'late' THEN 2
                    WHEN attendance_response = 'late_deemed_absent' THEN 3
                    WHEN attendance_response = 'absent' THEN 4
                    WHEN attendance_response = 'unknown' THEN 5
                    WHEN attendance_response IS NULL THEN 5
                    ELSE 6
                END $direction");
        });
        $updatedSort = AllowedSort::callback('attendance-updated', function (Builder $query, bool $descending) use ($event) {
            $direction = $descending ? 'DESC' : 'ASC';
            $query->select('memberships.*')
                ->selectSub(
                    Attendance::query()
                        ->select('updated_at')
                        ->whereColumn('membership_id', 'memberships.id')
                        ->where('event_id', $event->id)
                        ->limit(1),
                    'attendance_updated'
                )
                ->orderBy('attendance_updated', $direction);
        });

        $filterInput = $request->validate([
            'filter' => ['sometimes', 'array'],
        ])['filter'] ?? [];
        $statusFilters = collect($filterInput['status.id'] ?? [])
            ->filter(fn ($status) => filled($status))
            ->values()
            ->all();
        $validatedStatusFilters = Validator::make(
            ['status_filters' => $statusFilters],
            [
                'status_filters' => ['array'],
                'status_filters.*' => ['string', Rule::in(collect(SingerStatus::cases())->pluck('value')->all())],
            ],
        )->validate()['status_filters'];

        $query = Membership::query()
            ->consideredForEvent($event)
            ->when($validatedStatusFilters !== [], fn (Builder $query) => $query->whereHas(
                'status',
                fn (Builder $statusQuery) => $statusQuery->whereIn('status', $validatedStatusFilters),
            ))
            ->with([
                'user',
                'enrolments.voice_part',
                'enrolments.ensemble',
                'status',
                'attendances' => fn($query) => $query->where('event_id', '=', $event->id),
            ]);

        $pagination = QueryBuilder::for($query)
            ->allowedFilters([
                AllowedFilter::callback('user.name', function (Builder $query, $value) {
                    $terms = preg_split('/\s+/', trim((string) $value), -1, PREG_SPLIT_NO_EMPTY);

                    $query->whereHas('user', function (Builder $query) use ($terms) {
                        foreach ($terms as $term) {
                            $query->where(function (Builder $query) use ($term) {
                                $like = "%{$term}%";

                                $query->where('first_name', 'LIKE', $like)
                                    ->orWhere('last_name', 'LIKE', $like)
                                    ->orWhere('email', 'LIKE', $like);
                            });
                        }
                    });
                }),
                AllowedFilter::callback('enrolments.voice_part_id', fn(Builder $query, $value) => $query
                    ->whereHas('enrolments', fn(Builder $query) => $query
                        ->whereIn('voice_part_id', (array) $value)
                    )
                ),
                AllowedFilter::callback('enrolments.ensemble_id', fn(Builder $query, $value) => $query
                    ->whereHas('enrolments', fn(Builder $query) => $query
                        ->whereIn('ensemble_id', (array) $value)
                    )
                ),
                AllowedFilter::callback('attendance.response', function (Builder $query, $value) use ($event) {
                    $responses = (array) $value;
                    $query->whereHas('attendances', fn($query) => $query->where('event_id', $event->id)->whereIn('response', $responses));
                }),
                AllowedFilter::callback('status.id', function (Builder $query, $value) {
                    $query->whereHas('status', fn($q) => $q
                        ->whereIn('status', (array) $value)
                    );
                }),
            ])
            ->allowedSorts([
                ...$this->singerSorts(),
                $attendanceSort,
                $updatedSort,
            ])
            ->defaultSort($this->singerSorts()[0])
            ->paginate(50)
            ->appends(request()->query());

        $singers = collect($pagination->items())->map(function ($membership) use ($event) {
            $membership->attendance = $membership->attendances->first() ?? Attendance::Null();
            $membership->user->append('avatar_url');

            if ($event->ensembles->isNotEmpty()) {
                $membership->setRelation('enrolments', $membership->enrolments->filter(function ($enrolment) use ($event) {
                    return $event->ensembles->contains($enrolment->ensemble_id);
                })->values());
            }

            return $membership;
        });

        return Inertia::render('Events/Attendance/Index', [
            'event' => $event->load('ensembles'),
            'allSingers' => $singers,
            'pagination' => $pagination,
            'individualCheckInUrl' => $this->getCheckInUrl($event),
            'voiceParts' => VoicePart::all()->values(),
            'ensembles' => Ensemble::forUser()->get()->values(),
            'totalEnsemblesCount' => Ensemble::count(),
            'singerStatuses' => array_map(fn($s) => [
                'id' => $s->value,
                'name' => $s->label(),
                'slug' => $s->value,
            ], SingerStatus::cases()),
            'counts' => [
                'present' => $event->singers_attendance('present')->count(),
                'late' => $event->singers_attendance('late')->count(),
                'late_deemed_absent' => $event->singers_attendance('late_deemed_absent')->count(),
                'absent' => $event->singers_attendance('absent')->count(),
                'absent_reason' => $event->singers_attendance('absent')
                    ->whereHas('attendances', fn ($query) => $query
                        ->where('event_id', $event->id)
                        ->whereNotNull('absent_reason'))
                    ->count(),
                'unknown' => $event->singers_attendance_missing()->count(),
            ],
        ]);
    }

    private function getCheckInUrl(Event $event): string
    {
        if (!auth()->user()->can('create', Attendance::class)) {
            return '';
        }

        if ($event->is_repeating) {
            return URL::temporarySignedRoute('events.check-ins.index', $event->repeat_until, ['event' => $event->repeat_parent_id]);
        }

        return URL::temporarySignedRoute('events.check-ins.index', $event->end_date, ['event' => $event]);
    }

    public function update(Event $event, Membership $singer, Request $request): RedirectResponse
    {
        $this->authorize('create', Attendance::class);

        $validated = $request->validate([
            'response' => ['required', 'in:unknown,absent,late,late_deemed_absent,present'],
            'absent_reason' => ['nullable', 'string', 'max:50'],
        ]);

        abort_unless($event->recordAttendance($singer->id, [
            'response' => $validated['response'],
            'absent_reason' => $this->shouldStoreReason($validated['response'])
                ? ($validated['absent_reason'] ?? null)
                : null,
            'source' => 'manual',
        ]) !== null, 403, 'This singer was not invited to the event.');

        return redirect()
            ->route('events.attendances.index', ['event' => $event])
            ->with(['status' => 'Attendance recorded.']);
    }

    public function updateAll(Event $event, Request $request): RedirectResponse
    {
        $this->authorize('create', Attendance::class);

        $validated = $request->validate([
            'attendance_response' => ['required', 'array'],
            'attendance_response.*' => ['required', 'in:unknown,absent,late,late_deemed_absent,present'],
            'absent_reason' => ['nullable', 'array'],
            'absent_reason.*' => ['nullable', 'string', 'max:50'],
        ]);

        $absentReason = $validated['absent_reason'] ?? [];
        $responses = $validated['attendance_response'];
        DB::transaction(function () use ($event, $responses, $absentReason): void {
            foreach ($responses as $membership_id => $response) {
                abort_unless($event->recordAttendance((int) $membership_id, [
                    'response' => $response,
                    'absent_reason' => $this->shouldStoreReason($response)
                        ? ($absentReason[$membership_id] ?? null)
                        : null,
                    'source' => 'manual',
                ]) !== null, 403, 'This singer was not invited to the event.');
            }
        });

        return redirect()
            ->route('events.show', ['event' => $event])
            ->with(['status' => 'Attendance recorded.']);
    }

    private function shouldStoreReason(string $response): bool
    {
        return collect(['absent', 'late', 'late_deemed_absent'])->contains($response);
    }

    public function bulkUpdate(Event $event, Request $request): RedirectResponse
    {
        $this->authorize('create', Attendance::class);

        $validated = $request->validate([
            'singer_ids' => ['required', 'array'],
            'singer_ids.*' => ['exists:memberships,id'],
            'response' => ['required', 'in:unknown,absent,late,late_deemed_absent,present'],
        ]);

        $singerIds = $validated['singer_ids'];
        $response = $validated['response'];

        DB::transaction(function () use ($event, $singerIds, $response): void {
            foreach ($singerIds as $singerId) {
                abort_unless($event->recordAttendance((int) $singerId, [
                    'response' => $response,
                    'absent_reason' => null,
                    'source' => 'manual',
                ]) !== null, 403, 'This singer was not invited to the event.');
            }
        });

        return redirect()
            ->route('events.attendances.index', ['event' => $event])
            ->with(['status' => 'Attendance updated for ' . count($singerIds) . ' singers.']);
    }
}
