<?php

namespace App\Http\Controllers;

use App\CustomSorts\EventTypeSort;
use App\Features\ForumFeature;
use App\Http\Requests\BulkDestroyEventRequest;
use App\Http\Requests\BulkUpdateEventRequest;
use App\Http\Requests\EventEditRequest;
use App\Http\Requests\EventRequest;
use App\Models\Attendance;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\EventType;
use App\Models\Role;
use App\Models\VoicePart;
use App\Notifications\EventCreated;
use App\Notifications\EventUpdated;
use App\Services\ForumTopicList;
use App\Services\MemberTargetingPreview;
use App\Services\UpdateSingleEventStrategy;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class EventController extends Controller
{
    public function __construct(private ForumTopicList $forumTopicList)
    {
        $this->authorizeResource(Event::class);
    }

    public function index(Request $request): Response
    {
        $totalEnsemblesCount = Ensemble::count();
        $userEnsemblesCount = (auth()->user()?->isSuperAdmin || auth()->user()?->membership?->hasAbility('events_update'))
            ? $totalEnsemblesCount
            : auth()->user()?->membership?->enrolments->count() ?? 0;

        return Inertia::render('Events/Index', [
            'events' => $this->getEvents(),
            'eventTypes' => EventType::all()->values(),
            'userEnsemblesCount' => $userEnsemblesCount,
            'ensembles' => Ensemble::forUser('events_update')->get(),
            'calendarSyncUrl' => $this->getCalendarSyncUrl(),
        ]);
    }

    private function getCalendarSyncUrl(): string
    {
        return URL::signedRoute('events.feed', [
            'tenant' => tenant()->id,
            'user' => Crypt::encryptString((string)auth()->id()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Events/Create', [
            'types' => EventType::all()->values(),
            ...$this->targetingOptions(),
        ]);
    }

    public function store(EventRequest $request, MemberTargetingPreview $targetingPreview): RedirectResponse
    {
        $validated = $request->validated();
        $event = Event::create($request->safe()->except([
            'send_notification',
            'notification_message',
            'ensembles',
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
        ]));
        $event->syncTargetingToRepeats(
            $validated['ensembles'] ?? [],
            collect($validated)->only([
                'member_singer_ids',
                'member_role_ids',
                'member_voice_part_ids',
            ])->all(),
        );

        if (!$request->has('send_notification') || $request->boolean('send_notification')) {
            $notification = new EventCreated($event);
            $recipients = $this->targetingRecipients($targetingPreview, $event);
            Notification::send($recipients, $notification);
            $notification->log($event->id, $recipients->first());
        }

        return redirect()
            ->route('events.show', [$event])
            ->with(['status' => 'Event created. ']);
    }

    public function show(Event $event): Response
    {
        $user = auth()->user();
        $forumEnabled = ForumFeature::tenantEnabled(tenant());
        $topicCategories = $forumEnabled ? $this->forumTopicList->categoryOptions($user) : collect();

        $event->load([
            'repeat_parent:id,call_time',
            'my_attendance',
            'my_rsvp',
            'activities' => fn ($query) => $query->orderBy('order'),
            'activities.song',
            'member_users',
            'member_roles',
            'member_voice_parts',
        ])
            ->append(['in_future', 'is_repeat_parent', 'parent_in_past']);

        $event->can = [
            'update_event' => auth()->user()?->can('update', $event),
            'delete_event' => auth()->user()?->can('delete', $event),
        ];

        return Inertia::render('Events/Show', [
            'event' => $event,
            'discussionTopics' => $forumEnabled ? $this->forumTopicList->attachedTo($event, $user) : collect(),
            'topicCategories' => $topicCategories,
            'mentionableSingersByCategory' => $topicCategories->isNotEmpty()
                ? $this->forumTopicList->mentionableSingersByCategory($user)
                : [],
            'individualCheckInUrl' => $this->getCheckInUrl($event),
            'rsvpCount' => [
                'yes' => $event->singers_rsvp_response('yes')->count(),
                'maybe' => $event->singers_rsvp_response('maybe')->count(),
                'no' => $event->singers_rsvp_response('no')->count(),
                'unknown' => $event->singers_rsvp_missing()->count(),
            ],
            'voicePartsRsvpCount' => [
                'yes' => $event->voice_parts_rsvp_response_count('yes')->get(),
            ],
            'attendanceCount' => [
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
            'voicePartsAttendanceCount' => [
                'present' => $event->voice_parts_attendance_count('present')->get(),
                'late' => $event->voice_parts_attendance_count('late')->get(),
            ],
            'addToCalendarLinks' => [
                'google' => $event->add_to_calendar_link?->google(),
                'webOutlook' => $event->add_to_calendar_link?->webOutlook(),
                'ics' => $event->add_to_calendar_link?->ics(),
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

    public function edit(Event $event, EventEditRequest $request): Response
    {
        $event->load(['member_users', 'member_roles', 'member_voice_parts']);

        return Inertia::render('Events/Edit', [
            'event' => $event,
            'types' => EventType::all()->values(),
            'mode' => $request->validated('mode'),
            ...$this->targetingOptions(),
        ]);
    }

    public function update(Event $event, EventRequest $request, MemberTargetingPreview $targetingPreview): RedirectResponse
    {
        if ($event->is_repeating) {
            return back()->with(['status' => 'The server tried to edit a repeating event incorrectly.', 'success' => false]);
        }

        $validated = $request->validated();
        $event->fill($request->safe()->except([
            'send_notification',
            'notification_message',
            'ensembles',
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
        ]));

        try {
            $event->ensureRescheduleIsAllowed();
        } catch (\BadMethodCallException $exception) {
            return back()->with(['error' => $exception->getMessage()]);
        }

        $original = $event->getOriginal();
        $event->save();

        if (($validated['is_repeating'] ?? false) && !$event->isRepeatDirty()) {
            $event->createRepeats();
        }

        if (array_intersect(['ensembles', 'member_singer_ids', 'member_role_ids', 'member_voice_part_ids'], array_keys($validated))) {
            $event->syncTargetingToRepeats(
                $validated['ensembles'] ?? $event->ensembles()->pluck('ensembles.id')->all(),
                collect($validated)->only([
                    'member_singer_ids',
                    'member_role_ids',
                    'member_voice_part_ids',
                ])->all(),
            );
        }

        if ($validated['send_notification'] ?? false) {
            $notification = new EventUpdated($event, $original, $validated['notification_message'] ?? null);
            $recipients = $this->targetingRecipients($targetingPreview, $event);
            Notification::send($recipients, $notification);
            $notification->log($event->id, $recipients->first());
        }

        return redirect()
            ->route('events.show', [$event])
            ->with(['status' => 'Event updated. ']);
    }

    public function destroy(Event $event): RedirectResponse
    {
        $event->delete();

        return redirect()
            ->route('events.index')
            ->with(['status' => 'Event deleted. ']);
    }

    public function clone(Event $event): RedirectResponse
    {
        $this->authorize('create', Event::class);

        $clone = $event
            ->load('type')
            ->replicate()
            ->fill([
                'title' => 'Copy of ' . $event->title,
                'created_at' => now(),
                'updated_at' => now(),

                'is_repeating' => false,
                'repeat_parent_id' => null,
                'repeat_frequency_amount' => 0,
                'repeat_frequency_unit' => '',
            ]);

        $clone->type()->associate($event->type);

        $clone->save();
        $clone->syncTargetingToRepeats($event->ensembles->modelKeys(), $event->memberTargetSelectionValues());

        return redirect()
            ->route('events.show', [$clone])
            ->with(['status' => 'Event cloned. ']);
    }

    public function bulkUpdate(BulkUpdateEventRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $eventIds = collect($validated['event_ids']);

        if (filled($validated['event_type_id'] ?? null)) {
            $updateData = ['type_id' => $validated['event_type_id']];

            $recurringEvents = Event::whereIn('id', $eventIds)
                ->where(function (Builder $query) {
                    $query->where('is_repeating', true);
                })
                ->with(['repeat_children'])
                ->get();

            $singleEventIds = $eventIds->diff($recurringEvents->modelKeys());
            if ($singleEventIds->isNotEmpty()) {
                Event::whereIn('id', $singleEventIds)->update($updateData);
            }

            $updateStrategy = new UpdateSingleEventStrategy();
            $recurringEvents->each(function (Event $event) use ($updateData, $updateStrategy): void {
                $updateStrategy->handle($event, $updateData);
            });
        }

        if (array_key_exists('ensemble_ids', $validated)) {
            $ensembleIds = $validated['ensemble_ids'] ?? [];
            Event::query()
                ->whereIn('id', $eventIds)
                ->get()
                ->each(fn (Event $event) => $event->syncTargetingOnOccurrence($ensembleIds, []));
        }

        return redirect()
            ->route('events.index')
            ->with(['status' => $eventIds->count() . ' events updated. ']);
    }

    public function bulkDestroy(BulkDestroyEventRequest $request): RedirectResponse
    {
        $eventIds = collect($request->validated('event_ids'));

        Event::whereIn('id', $eventIds)->delete();

        return redirect()
            ->route('events.index')
            ->with(['status' => $eventIds->count() . ' events deleted.']);
    }

    private function getEvents(): LengthAwarePaginator
    {
        return QueryBuilder::for(Event::class)
            ->forEnsembles()
            ->visibleTo(auth()->user())
            ->allowedFilters([
                'title',
                AllowedFilter::exact('type.id'),
                AllowedFilter::scope('date')->default(['upcoming']),
                AllowedFilter::exact('ensembles.id'),
            ])
            ->with([
                'repeat_parent:id,call_time',
                'my_rsvp',
            ])
            ->withCount([
                'rsvps as going_count' => function ($query) {
                    $query->where('response', '=', 'yes');
                },
                'attendances as present_count' => function ($query) {
                    $query->whereIn('response', ['present', 'late']);
                },
            ])
            ->allowedSorts([
                'title',
                'start_date',
                AllowedSort::custom('type-title', new EventTypeSort(), 'type'),
                'created_at',
            ])
            ->defaultSort('start_date')
            ->paginate(50)->appends(request()->query())
            ->through(fn($event) => $event->append(['is_repeat_parent']));
    }

    /** @return array<string, mixed> */
    private function targetingOptions(): array
    {
        return [
            'ensembles' => Ensemble::all()->values(),
            'roles' => Role::where('name', '!=', 'User')->get()->values(),
            'voiceParts' => VoicePart::all()->values(),
        ];
    }

    private function targetingRecipients(MemberTargetingPreview $targetingPreview, Event $event): Collection
    {
        $targets = $event->memberTargetSelectionValues();

        return $targetingPreview->eligibleMembers([
            'audience_type' => 'event_members',
            'singer_ids' => $targets['member_singer_ids'],
            'role_ids' => $targets['member_role_ids'],
            'voice_part_ids' => $targets['member_voice_part_ids'],
            'ensemble_ids' => $event->ensembles()->pluck('ensembles.id')->all(),
        ])->get()->pluck('user');
    }
}
