<?php

namespace App\Http\Controllers;

use App\Http\Requests\EventRequest;
use App\Models\Event;
use App\Notifications\EventUpdated;
use App\Services\DeleteRecurringEvent;
use App\Services\MemberTargetingPreview;
use App\Services\UpdateRecurringEvent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;

class RecurringEventController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(Event::class);
    }

    /**
     * @param Request $request
     * @param Event $event
     * @param string $mode 'single'|'following'|'all'
     * @return RedirectResponse
     */
    public function edit(Request $request, Event $event, string $mode): RedirectResponse
    {
        $url = match ($mode) {
            'single' => route('events.edit', ['event' => $event, 'mode' => 'single']),
            'following' => route('events.edit', ['event' => $event, 'mode' => 'following']),
            'all' => route('events.edit', ['event' => $event->repeat_parent, 'mode' => $mode])
        };

        return redirect($url);
    }

    /**
     * @param Event $event
     * @param EventRequest $request
     * @param string $mode 'single'|'following'|'all'
     * @return RedirectResponse
     */
    public function update(Event $event, EventRequest $request, MemberTargetingPreview $targetingPreview, string $mode): RedirectResponse
    {
        if (! $event->is_repeating) {
            return back()->with(['error' => 'The server tried to edit a non-repeating event incorrectly.']);
        }

        $validated = $request->validated();
        $original = $event->getOriginal();

        try {
            UpdateRecurringEvent::handle($mode, $event, Arr::except($validated, [
                'send_notification',
                'notification_message',
                'member_singer_ids',
                'member_role_ids',
                'member_voice_part_ids',
            ]));
        } catch (\BadMethodCallException $exception) {
            return back()->with(['error' => $exception->getMessage()]);
        }

        if (array_intersect(['ensembles', 'member_singer_ids', 'member_role_ids', 'member_voice_part_ids'], array_keys($validated))) {
            $ensembleIds = $validated['ensembles'] ?? $event->ensembles()->pluck('ensembles.id')->all();
            $targets = Arr::only($validated, [
                'member_singer_ids',
                'member_role_ids',
                'member_voice_part_ids',
            ]);

            if ($mode === 'single') {
                $event->syncTargetingOnOccurrence($ensembleIds, $targets);
            } else {
                $event->syncTargetingToRepeats($ensembleIds, $targets);
            }
        }

        if ($validated['send_notification'] ?? false) {
            $notification = new EventUpdated($event, $original, $request->input('notification_message'));
            $recipients = $this->targetingRecipients($targetingPreview, $event);
            Notification::send($recipients, $notification);
            $notification->log($event->id, $recipients->first());
        }

        return redirect()
            ->route('events.show', [$event])
            ->with(['status' => 'Event updated. ']);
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

    /**
     * @param Request $request
     * @param Event $event
     * @param string $mode 'single'|'following'|'all'
     * @return RedirectResponse
     */
    public function destroy(Request $request, Event $event, string $mode): RedirectResponse
    {
        // No point being here if the event isn't repeating
        abort_if(! $event->is_repeating, 403, 'This action is intended for repeating events only.');

        DeleteRecurringEvent::handle($mode, $event);

        return redirect()
            ->route('events.index')
            ->with(['status' => 'Event(s) deleted. ']);
    }
}
