<?php

namespace App\Services;

use App\Models\Event;
use Illuminate\Support\Facades\DB;

class UpdateRecurringEvent
{
    public static function handle(string $mode, Event $event, array $attributes): bool
    {
        return DB::transaction(function () use ($mode, $event, $attributes): bool {
            self::lockProtectedOccurrences($mode, $event);

            return (self::getStrategy($mode))->handle($event, $attributes);
        });
    }

    private static function lockProtectedOccurrences(string $mode, Event $event): void
    {
        (match ($mode) {
            'single' => collect([$event]),
            'following' => collect([$event])->merge($event->nextRepeats()->get()),
            'all' => collect([$event])->merge($event->repeat_children()->get()),
        })
            ->filter(fn (Event $occurrence): bool => $occurrence->requiresInvitationProtection())
            ->each(fn (Event $occurrence) => $occurrence->reconcileAttendanceInvitations());
    }

    private static function getStrategy(string $mode): UpdateFollowingEventsStrategy|UpdateSingleEventStrategy|UpdateAllEventsStrategy
    {
        return match ($mode) {
            'single' => new UpdateSingleEventStrategy(),
            'following' => new UpdateFollowingEventsStrategy(),
            'all' => new UpdateAllEventsStrategy(),
        };
    }
}