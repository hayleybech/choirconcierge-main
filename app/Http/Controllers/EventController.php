<?php

namespace App\Http\Controllers;

use App\CustomSorts\EventTypeSort;
use App\Features\ForumFeature;
use App\Http\Requests\EventRequest;
use App\Models\Attendance;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\EventType;
use App\Models\Membership;
use App\Notifications\EventCreated;
use App\Notifications\EventUpdated;
use App\Services\ForumTopicList;
use App\Services\UpdateSingleEventStrategy;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\URL;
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
            'ensembles' => Ensemble::all()->values(),
        ]);
    }

    public function store(EventRequest $request): RedirectResponse
    {
        $event = Event::create($request->safe()->except(['send_notification', 'notification_message', 'ensembles']));

        if ($request->has('ensembles')) {
            $event->ensembles()->sync($request->input('ensembles'));
        }

        $notification = new EventCreated($event);
        $recipients = Membership::active()->with('user')->get()->pluck('user');
        Notification::send($recipients, $notification);
        $notification->log($event->id, $recipients->first());

        return redirect()
            ->route('events.show', [$event])
            ->with(['status' => 'Event created. ']);
    }

    public function show(Event $event): Response
    {
        $user = auth()->user();
        $forumEnabled = ForumFeature::tenantEnabled(tenant());
        $topicCategories = $forumEnabled ? $this->forumTopicList->categoryOptions($user) : collect();

        $event->load(['repeat_parent:id,call_time', 'my_attendance', 'my_rsvp', 'activities' => fn($query) => $query->orderBy('order'), 'activities.song'])
            ->append(['in_future', 'is_repeat_parent', 'parent_in_past']);

        $event->can = [
            'update_event' => auth()->user()?->can('update', $event),
            'delete_event' => auth()->user()?->can('delete', $event),
        ];

        return Inertia::render('Events/Show', [
            'event' => $event,
            'discussionTopics' => $forumEnabled ? $this->forumTopicList->attachedTo($event, $user) : collect(),
            'topicCategories' => $topicCategories,
            'mentionableSingers' => $topicCategories->isNotEmpty()
                ? $this->forumTopicList->mentionableSingers($user)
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

    public function edit(Event $event, Request $request): Response
    {
        return Inertia::render('Events/Edit', [
            'event' => $event,
            'types' => EventType::all()->values(),
            'mode' => $request->input('mode'),
            'ensembles' => Ensemble::all()->values(),
        ]);
    }

    public function update(Event $event, EventRequest $request)
    {
        if ($event->is_repeating) {
            return back()->with(['status' => 'The server tried to edit a repeating event incorrectly.', 'success' => false]);
        }

        $event->fill($request->safe()->except(['send_notification', 'notification_message', 'ensembles']));
        $original = $event->getOriginal();
        $event->save();

        if ($request->has('ensembles')) {
            $event->ensembles()->sync($request->input('ensembles'));
        }

        if ($request->input('is_repeating') && !$event->isRepeatDirty()) {
            $event->createRepeats();
        }

        if ($request->input('send_notification')) {
            $notification = new EventUpdated($event, $original, $request->input('notification_message'));
            $recipients = Membership::active()->with('user')->get()->pluck('user');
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

        return redirect()
            ->route('events.show', [$clone])
            ->with(['status' => 'Event cloned. ']);
    }

    public function bulkUpdate(Request $request): RedirectResponse
    {
        $this->authorize('update', Event::class);

        $request->validate([
            'event_ids' => 'required|array',
            'event_ids.*' => 'exists:events,id',
            'event_type_id' => 'nullable|exists:event_types,id',
            'ensemble_ids' => 'nullable|array',
            'ensemble_ids.*' => 'exists:ensembles,id',
        ]);

        $eventIds = $request->input('event_ids');

        if ($request->filled('event_type_id')) {
            $updateData = ['type_id' => $request->event_type_id];

            $recurringEvents = Event::whereIn('id', $eventIds)
                ->where(function (Builder $query) {
                    $query->where('is_repeating', true);
                })
                ->with(['repeat_children'])
                ->get();

            $singleEventIds = array_diff($eventIds, $recurringEvents->pluck('id')->toArray());
            if (!empty($singleEventIds)) {
                Event::whereIn('id', $singleEventIds)->update($updateData);
            }

            if ($recurringEvents->isNotEmpty()) {
                $strategy = new UpdateSingleEventStrategy();
                foreach ($recurringEvents as $event) {
                    $strategy->handle($event, $updateData);
                }
            }
        }

        if ($request->has('ensemble_ids')) {
            $ensembleIds = $request->input('ensemble_ids');
            foreach ($eventIds as $eventId) {
                (new Event(['id' => $eventId]))->setRawAttributes(['id' => $eventId], true)->ensembles()->sync($ensembleIds);
            }
        }

        return redirect()
            ->route('events.index')
            ->with(['status' => count($eventIds) . ' events updated. ']);
    }

    public function bulkDestroy(Request $request): RedirectResponse
    {
        $this->authorize('delete', Event::class);

        $request->validate([
            'event_ids' => 'required|array',
            'event_ids.*' => 'exists:events,id',
        ]);

        $eventIds = $request->input('event_ids');

        Event::whereIn('id', $eventIds)->delete();

        return redirect()
            ->route('events.index')
            ->with(['status' => count($eventIds) . ' events deleted.']);
    }

    private function getEvents(): LengthAwarePaginator
    {
        return QueryBuilder::for(Event::class)
            ->forEnsembles()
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
}
