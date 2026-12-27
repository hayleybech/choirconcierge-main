<?php

namespace App\Http\Controllers;

use App\Http\Requests\BulkUpdateRsvpRequest;
use App\Http\Requests\SaveOwnRsvpRequest;
use App\Http\Requests\UpdateSingerRsvpRequest;
use App\Models\CustomField;
use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\Membership;
use App\Models\Rsvp;
use App\Enums\SingerStatus;
use App\Models\User;
use App\Models\VoicePart;
use App\Traits\HasSingerSorts;
use Auth;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class RsvpController extends Controller
{
    use HasSingerSorts;

    public function __construct()
    {
        $this->authorizeResource(Rsvp::class);
    }

    public function index(Event $event): Response
    {
        $this->authorize('viewAny', Rsvp::class);

        $rsvpSort = AllowedSort::callback('rsvp-response', function (Builder $query, bool $descending) use ($event) {
            $direction = $descending ? 'DESC' : 'ASC';
            $query->select('memberships.*')
                ->selectSub(
                    Rsvp::query()
                        ->select('response')
                        ->whereColumn('membership_id', 'memberships.id')
                        ->where('event_id', $event->id)
                        ->limit(1),
                    'rsvp_response'
                )
                ->orderByRaw("CASE
                    WHEN rsvp_response = 'yes' THEN 1
                    WHEN rsvp_response = 'maybe' THEN 2
                    WHEN rsvp_response = 'no' THEN 3
                    WHEN rsvp_response IS NULL THEN 4
                    ELSE 5
                END $direction");
        });
        $updatedSort = AllowedSort::callback('rsvp-updated', function (Builder $query, bool $descending) use ($event) {
            $direction = $descending ? 'DESC' : 'ASC';
            $query->select('memberships.*')
                ->selectSub(
                    Rsvp::query()
                        ->select('updated_at')
                        ->whereColumn('membership_id', 'memberships.id')
                        ->where('event_id', $event->id)
                        ->limit(1),
                    'rsvp_updated'
                )
                ->orderBy('rsvp_updated', $direction);
        });

        $dietaryMedicalSort = AllowedSort::callback('dietary-medical', function (Builder $query, bool $descending) {
            $direction = $descending ? 'DESC' : 'ASC';
            $query->select('memberships.*')
                ->selectSub(
                    User::query()
                        ->selectRaw("(CASE WHEN (dietary_requirements IS NOT NULL AND dietary_requirements != '') OR (medical_conditions IS NOT NULL AND medical_conditions != '') THEN 0 ELSE 1 END)")
                        ->whereColumn('id', 'memberships.user_id')
                        ->limit(1),
                    'has_dietary_medical'
                )
                ->orderBy('has_dietary_medical', $direction);
        });

        $defaultStatus = SingerStatus::MEMBERS->value;

        $query = Membership::forEvent($event)
            ->when($event->ensembles()->exists(), fn (Builder $query) => $query->active())
            ->with([
                'user',
                'enrolments.voice_part',
                'enrolments.ensemble',
                'status',
                'customFields',
                'rsvps' => fn($query) => $query->where('event_id', '=', $event->id),
            ]);

        $pagination = QueryBuilder::for($query)
            ->allowedFilters([
                AllowedFilter::callback('user.name', fn(Builder $query, $value) => $query
                    ->whereHas('user', fn(Builder $query) => $query
                        ->whereRaw('CONCAT(first_name, ?, last_name) LIKE LOWER(?)', [' ', "%$value%"])
                        ->orWhereRaw('email LIKE LOWER(?)', ["%$value%"])
                    )),
                AllowedFilter::callback('enrolments.voice_part_id', fn(Builder $query, $value) => $query
                    ->whereHas('enrolments', fn(Builder $query) => $query
                        ->whereIn('voice_part_id', (array)$value)
                    )
                ),
                AllowedFilter::callback('enrolments.ensemble_id', fn(Builder $query, $value) => $query
                    ->whereHas('enrolments', fn(Builder $query) => $query
                        ->whereIn('ensemble_id', (array)$value)
                    )
                ),
                AllowedFilter::callback('rsvp.response', function (Builder $query, $value) use ($event) {
                    $responses = (array)$value;
                    $query->where(function (Builder $query) use ($responses, $event) {
                        if (in_array('unknown', $responses)) {
                            $query->whereDoesntHave('rsvps', fn($query) => $query->where('event_id', $event->id))
                                ->orWhereHas('rsvps', fn($query) => $query->where('event_id', $event->id)->whereIn('response', $responses));
                        } else {
                            $query->whereHas('rsvps', fn($query) => $query->where('event_id', $event->id)->whereIn('response', $responses));
                        }
                    });
                }),
                AllowedFilter::callback('status.id', function (Builder $query, $value) {
                    $query->whereHas('status', fn($q) => $q
                        ->whereIn('status', (array)$value)
                    );
                })->default([$defaultStatus]),
            ])
            ->allowedSorts([
                ...$this->singerSorts(),
                $rsvpSort,
                $updatedSort,
                $dietaryMedicalSort,
            ])
            ->defaultSort($this->singerSorts()[0])
            ->paginate(50)
            ->appends(request()->query());

        $singers = collect($pagination->items())->map(function ($membership) use ($event) {
            $membership->rsvp = $membership->rsvps->first() ?? Rsvp::Null();

            if ($event->ensembles->isNotEmpty()) {
                $membership->setRelation('enrolments', $membership->enrolments->filter(function ($enrolment) use ($event) {
                    return $event->ensembles->contains($enrolment->ensemble_id);
                })->values());
            }

            return $membership;
        });

        return Inertia::render('Events/Rsvps/Index', [
            'event' => $event->load('ensembles'),
            'allSingers' => $singers,
            'pagination' => $pagination,
            'canEditRsvps' => auth()->user()->can('viewAny', Rsvp::class) && ! $event->in_past,
            'totalEnsemblesCount' => Ensemble::count(),
            'voiceParts' => VoicePart::all()->values(),
            'ensembles' => Ensemble::forUser()->get()->values(),
            'singerStatuses' => array_map(fn($s) => [
                'id' => $s->value,
                'name' => $s->label(),
                'slug' => $s->value,
            ], SingerStatus::cases()),
            'customFields' => CustomField::all()->values(),
            'counts' => [
                'yes' => $event->singers_rsvp_response('yes')->count(),
                'maybe' => $event->singers_rsvp_response('maybe')->count(),
                'no' => $event->singers_rsvp_response('no')->count(),
                'unknown' => $event->singers_rsvp_missing()->count(),
            ],
        ]);
    }

    public function updateSinger(Event $event, Membership $singer, UpdateSingerRsvpRequest $request): RedirectResponse
    {
        abort_unless($event->relevant_memberships()->whereKey($singer->id)->exists(), 404);

        $validated = $request->validated();

        $this->saveSingerRsvp($event, $singer->id, $validated['response'], $validated['details'] ?? null);

        return redirect()
            ->route('events.rsvps.index', ['event' => $event])
            ->with(['status' => 'RSVP recorded.']);
    }

    public function bulkUpdate(Event $event, BulkUpdateRsvpRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $singerIds = collect($validated['singer_ids'])
            ->map(fn (int|string $singerId): int => (int) $singerId);

        Rsvp::query()->upsert(
            $singerIds->map(fn (int $singerId): array => [
                'event_id' => $event->id,
                'membership_id' => $singerId,
                'response' => $validated['response'],
                'details' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ])->all(),
            ['event_id', 'membership_id'],
            ['response', 'details', 'updated_at'],
        );

        return redirect()
            ->route('events.rsvps.index', ['event' => $event])
            ->with(['status' => 'RSVPs recorded.']);
    }

    private function saveSingerRsvp(Event $event, int $singerId, string $response, ?string $details): void
    {
        $event->rsvps()->updateOrCreate(
            ['membership_id' => $singerId],
            [
                'response' => $response,
                'details' => in_array($response, ['maybe', 'no'], true) ? $details : null,
            ],
        );
    }

    public function store(SaveOwnRsvpRequest $request, Event $event): RedirectResponse
    {
        $validated = $request->validated();
        $membership = Auth::user()->membership;

        $this->assertMemberCanRsvp($event, $membership);

        $event->rsvps()->updateOrCreate(
            ['membership_id' => $membership->id],
            [
                'response' => $validated['rsvp_response'],
                'details' => in_array($validated['rsvp_response'], ['maybe', 'no'], true)
                    ? ($validated['details'] ?? null)
                    : null,
            ]
        );

        return back()->with(['status' => 'RSVP saved.']);
    }

    public function update(SaveOwnRsvpRequest $request, Event $event, Rsvp $rsvp): RedirectResponse
    {
        $validated = $request->validated();
        $membership = Auth::user()->membership;

        $this->assertMemberCanRsvp($event, $membership);

        $event->rsvps()->updateOrCreate(
            ['membership_id' => $membership->id],
            [
                'response' => $validated['rsvp_response'],
                'details' => in_array($validated['rsvp_response'], ['maybe', 'no'], true)
                    ? ($validated['details'] ?? null)
                    : null,
            ]
        );

        return back()->with(['status' => 'RSVP saved.']);
    }

    public function destroy(Event $event, Rsvp $rsvp): RedirectResponse
    {
        $rsvp->delete();

        return back()->with(['status' => 'RSVP deleted.']);
    }

    private function assertMemberCanRsvp(Event $event, Membership $membership): void
    {
        if (! $event->isTargetedToMembership($membership)) {
            abort(403, 'You are not eligible to RSVP for this event.');
        }

        if ($event->ensembles->isNotEmpty() && ! $event->relevant_memberships()->whereKey($membership->id)->exists()) {
            abort(403, 'You are not eligible to RSVP for this event.');
        }
    }
}
