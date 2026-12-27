<?php

namespace App\Models;

use App\Models\Traits\TenantTimezoneDates;
use App\Models\Traits\HasEnsembles;
use App\Models\Traits\HasMemberTargets;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Spatie\CalendarLinks\Exceptions\InvalidLink;
use Spatie\CalendarLinks\Link;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

/**
 * Class Event
 *
 * Columns
 * @property int $id
 * @property string $title
 * @property int $type_id
 * @property Carbon $call_time
 * @property Carbon $start_date
 * @property Carbon $end_date
 * @property Carbon|null $invitations_locked_at
 * @property Carbon|null $attendance_report_sent_at
 * @property string $location_place_id
 * @property string $location_icon
 * @property string $location_name
 * @property string $location_address
 * @property string $description
 * @property Carbon $created_at
 * @property Carbon $updated_at
 *
 * Columns - Repeating events
 * @property bool $is_repeating
 * @property int $repeat_parent_id
 * @property Carbon $repeat_until
 * @property int $repeat_frequency_amount e.g. 2 (day) - fortnightly
 * @property string $repeat_frequency_unit (day, week, month, year)
 *
 * Attributes
 * @property bool $in_past
 * @property bool $in_future
 * @property bool $is_repeat_parent
 * @property bool $parent_in_past
 * @property Rsvp $my_rsvp
 *
 * Relationships
 * @property EventType $type
 * @property Collection<Rsvp> $rsvps
 * @property Attendance $my_attendance
 * @property Collection<Attendance> $attendances
 * @property Collection<EventActivity> $activities
 *
 * Relationships - Repeating Events
 * @property Event $repeat_parent
 * @property Collection<Event> $repeat_children
 */
class Event extends Model
{
    use BelongsToTenant, SoftDeletes, HasFactory, TenantTimezoneDates, HasEnsembles, HasMemberTargets;

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'title',
        'start_date',
        'end_date',
        'call_time',
        'location_place_id',
        'location_name',
        'location_address',
        'description',
        'type_id',

        'is_repeating',
        'repeat_parent_id',
        'repeat_until',
        'repeat_frequency_amount',
        'repeat_frequency_unit',
        'created_at',
        'updated_at',
    ];

    protected $with = ['type', 'ensembles'];

    protected $casts = [
        'is_repeating' => 'boolean',
        'updated_at' => 'datetime',
        'created_at' => 'datetime',
        'start_date' => 'datetime',
        'end_date' => 'datetime',
        'invitations_locked_at' => 'datetime',
        'attendance_report_sent_at' => 'datetime',
        'call_time' => 'datetime',
        'repeat_until' => 'datetime',
        'deleted_at' => 'datetime',
    ];

    protected function memberTargetModelClass(): string
    {
        return EventMemberTarget::class;
    }

    protected function supportsMemberSingerStatusTargets(): bool
    {
        return false;
    }

    protected function memberTargetTable(): string
    {
        return 'event_member_targets';
    }

    protected function memberTargetForeignKey(): string
    {
        return 'event_id';
    }

    /**
     * @param array<int, int|string> $ensembleIds
     * @param array<string, array<int, int|string>|array<int, string>> $targets
     */
    public function syncTargetingToRepeats(array $ensembleIds, array $targets): void
    {
        $targets = array_replace($this->memberTargetSelectionValues(), $targets);
        $this->syncTargeting($ensembleIds, $targets);
        $this->repeat_children()->get()->each(fn (Event $event) => $event->syncTargeting($ensembleIds, $targets));
    }

    /**
     * @param array<int, int|string> $ensembleIds
     * @param array<string, array<int, int|string>|array<int, string>> $targets
     */
    public function syncTargetingOnOccurrence(array $ensembleIds, array $targets): void
    {
        $this->syncTargeting($ensembleIds, array_replace($this->memberTargetSelectionValues(), $targets));
    }

    /**
     * @param array<int, int|string> $ensembleIds
     * @param array<string, array<int, int|string>|array<int, string>> $targets
     */
    private function syncTargeting(array $ensembleIds, array $targets): void
    {
        $this->reconcileAttendanceInvitations();
        $this->ensembles()->sync($ensembleIds);
        $this->syncMemberTargets($targets);
        $this->reconcileAttendanceInvitations();
    }

    private ?Link $_add_to_calendar_link;

    protected static function booted(): void
    {
        static::created(static function (self $event) {
            $event->createRepeats();
        });
    }

    /**
     * Generates occurrences for a repeating event
     * - Starts at the date of the second occurrence
     * - Increments the date by the frequency
     * - Loops until date is after the repeat end date
     * - Doesn't yet support repeat_frequency_amount (always = 1 for now)
     * - Doesn't yet differentiate between e.g. "every month on the 18th" and "every month on the 3rd thursday" and "every 30 days"
     */
    public function createRepeats(): void
    {
        if (! $this->is_repeating) {
            return;
        }

        $this->repeat_parent_id = $this->id;

        // temporary fix? repeat_until shouldn't ask for hours/min
        $this->repeat_until = $this->repeat_until->setHours($this->call_time->hour);
        $this->repeat_until = $this->repeat_until->setMinutes($this->call_time->minute);

        $this->save();

        $mysql_date_format = 'Y-m-d H:i:s';

        $event_occurrences = [];
        for ($occurrence = 1; ; $occurrence++) {
            $current_event_call_time = $this->repeatOccurrenceDate($this->call_time, $occurrence);

            if ($current_event_call_time > $this->repeat_until) {
                break;
            }

            $current_start_date = $this->repeatOccurrenceDate($this->start_date, $occurrence);
            $current_event_end_date = $this->repeatOccurrenceDate($this->end_date, $occurrence);

            $event_occurrences[] = $this->replicate()
                ->fill([
                    'start_date' => tz_from_tenant_to_utc($current_start_date->toString())->format($mysql_date_format),
                    'end_date' => tz_from_tenant_to_utc($current_event_end_date->toString())->format(
                        $mysql_date_format,
                    ),
                    'call_time' => tz_from_tenant_to_utc($current_event_call_time->toString())->format(
                        $mysql_date_format,
                    ),
                    'repeat_until' => tz_from_tenant_to_utc($this->repeat_until->toString())->format(
                        $mysql_date_format,
                    ),
                    'created_at' => Carbon::now()->format($mysql_date_format),
                    'updated_at' => Carbon::now()->format($mysql_date_format),
                ])
                ->attributesToArray();
        }
        DB::table('events')->insert($event_occurrences);
    }

    private function repeatOccurrenceDate(Carbon $date, int $occurrence): Carbon
    {
        return $this->repeat_frequency_unit === 'months'
            ? $date->copy()->addMonthsNoOverflow($occurrence)
            : $date->copy()->add($this->repeat_frequency_unit, $occurrence);
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(EventType::class, 'type_id');
    }

    public function rsvps(): HasMany
    {
        return $this->hasMany(Rsvp::class);
    }

    public function my_rsvp(): HasOne
    {
        return $this->hasOne(Rsvp::class)
            ->whereHas('member', fn ($query) => $query
                ->where('user_id', auth()->id())
                ->whereIn('tenant_id', fn ($tenantQuery) => $tenantQuery
                    ->select('tenant_id')
                    ->from('events')
                    ->whereColumn('events.id', 'rsvps.event_id')))
            ->withDefault(['response' => 'unknown']);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function activities(): HasMany
    {
        return $this->hasMany(EventActivity::class);
    }

    public function repeat_parent(): BelongsTo
    {
        return $this->belongsTo(__CLASS__, 'repeat_parent_id');
    }

    public function repeat_children(): HasMany
    {
        return $this->hasMany(__CLASS__, 'repeat_parent_id')->whereColumn('id', '!=', 'repeat_parent_id');
    }

    public function repeat_siblings(): Builder
    {
        return self::query()
            ->where('id', '!=', $this->id)
            ->where('repeat_parent_id', '=', $this->repeat_parent_id);
    }

    public function nextRepeats(): Builder
    {
        return $this->repeat_siblings()->whereDate('start_date', '>', $this->start_date);
    }

    public function nextRepeat(): self|Model|null
    {
        return $this->nextRepeats()
            ->orderBy('start_date')
            ->first();
    }

    public function prevRepeats(): Builder
    {
        return $this->repeat_siblings()->whereDate('start_date', '<', $this->start_date);
    }

    public function prevRepeat(): self|Model|null
    {
        return $this->prevRepeats()
            ->orderBy('start_date', 'desc')
            ->first();
    }

    public function my_attendance(): HasOne
    {
        return $this->hasOne(Attendance::class)
            ->where(
                'membership_id',
                '=',
                auth()->user()->membership?->id ?? 0,
            )
            ->withDefault(['response' => 'unknown']);
    }

    public function relevant_memberships(): Builder
    {
        return Membership::eligibleForEvent($this)
            ->when(! $this->hasMemberTargets(), fn (Builder $query) => $query->active());
    }

    /**
     * Membership status history wasn't tracked before this event, so attendance can't be based on who was active.
     */
    public function isBeforeMembershipHistory(): bool
    {
        return $this->start_date->lt(tz_from_tenant_to_utc(MembershipStatus::HISTORY_TRACKED_FROM));
    }

    /**
     * Memberships considered for attendance at this event.
     */
    public function considered_memberships(): Builder
    {
        return Membership::consideredForEvent($this);
    }

    public function singers_rsvp_response(string $response): Builder
    {
        return $this->relevant_memberships()->whereHas('rsvps', function (Builder $query) use ($response) {
            $query->where('event_id', '=', $this->id)->where('response', '=', $response);
        });
    }

    public function voice_parts_rsvp_response_count(string $response)
    {
        return VoicePart::withCount([
            'enrolments as singers_count' => function ($query) {
                $query->whereHas('membership', function (Builder $query) {
                    $query->eligibleForEvent($this);
                });
            },
            'enrolments as singers_going_count' => function ($query) use ($response) {
                $query->whereHas('membership', function (Builder $query) use ($response) {
                    $query->eligibleForEvent($this)->whereHas('rsvps', function (Builder $query) use ($response) {
                        $query->where('event_id', '=', $this->id)
                            ->where('response', '=', $response);
                    });
                });
            }, ]);
    }

    public function singers_rsvp_missing(): Builder
    {
        return $this->relevant_memberships()->whereDoesntHave('rsvps', function (Builder $query) {
            $query->where('event_id', '=', $this->id);
        });
    }

    public function singers_attendance(string $response): Builder
    {
        return $this->considered_memberships()->whereHas('attendances', function (Builder $query) use ($response) {
            $query->where('event_id', '=', $this->id)->where('response', '=', $response);
        });
    }

    public function singers_attendance_missing(): Builder
    {
        return $this->considered_memberships()->whereDoesntHave('attendances', function (Builder $query) {
            $query->where('event_id', '=', $this->id)->where('response', '!=', 'unknown');
        });
    }

    public function voice_parts_attendance_count(string $response)
    {
        return VoicePart::withCount([
            'enrolments as singers_count' => function ($query) use ($response) {
                $query->whereHas('membership', function (Builder $query) {
                    $query->consideredForEvent($this);
                });
            },
            'enrolments as singers_response_count' => function ($query) use ($response) {
                $query->whereHas('membership', function (Builder $query) use ($response) {
                    $query->consideredForEvent($this)->whereHas('attendances', function (Builder $query) use ($response) {
                        $query->where('event_id', '=', $this->id)
                            ->where('response', '=', $response);
                    });
                });
            },
        ]);
    }

    public function getStartDateAttribute(?string $value): ?Carbon
    {
        return $value ? tz_from_utc_to_tenant($value) : null;
    }

    public function setStartDateAttribute(string $value): void
    {
        $this->attributes['start_date'] = tz_from_tenant_to_utc($value);
    }

    public function getEndDateAttribute(?string $value): ?Carbon
    {
        return $value ? tz_from_utc_to_tenant($value) : null;
    }

    public function setEndDateAttribute(string $value): void
    {
        $this->attributes['end_date'] = tz_from_tenant_to_utc($value);
    }

    public function getInvitationsLockedAtAttribute(?string $value): ?Carbon
    {
        return $value ? tz_from_utc_to_tenant($value) : null;
    }

    public function setInvitationsLockedAtAttribute(Carbon|string|null $value): void
    {
        $this->attributes['invitations_locked_at'] = match (true) {
            $value === null => null,
            $value instanceof Carbon => tz_from_tenant_to_utc(
                $value->copy()->timezone(tenant('timezone') ?? config('app.timezone'))->toDateTimeString(),
            ),
            default => tz_from_tenant_to_utc($value),
        };
    }

    public function getCallTimeAttribute(?string $value): ?Carbon
    {
        return $value ? tz_from_utc_to_tenant($value) : null;
    }

    public function setCallTimeAttribute(string $value): void
    {
        $this->attributes['call_time'] = tz_from_tenant_to_utc($value);
    }

    public function getRepeatUntilAttribute(?string $value): ?Carbon
    {
        return $value ? tz_from_utc_to_tenant($value) : null;
    }

    public function setRepeatUntilAttribute(string $value): void
    {
        $this->attributes['repeat_until'] = tz_from_tenant_to_utc($value);
    }

    public function getInPastAttribute(): bool
    {
        return $this->call_time < Carbon::now();
    }

    public function getInFutureAttribute(): bool
    {
        return $this->call_time > Carbon::now();
    }

    public function getIsRepeatParentAttribute(): bool
    {
        return $this->repeat_parent_id === $this->id;
    }

    public function getParentInPastAttribute(): ?bool
    {
        return $this->repeat_parent?->in_past ?? null;
    }

    public function getAddToCalendarLinkAttribute(): ?Link
    {
        if (! isset($this->_add_to_calendar_link)) {
            try {
                $this->_add_to_calendar_link = Link::create($this->title, $this->call_time, $this->end_date)
                    ->description($this->description ?? '')
                    ->address($this->location_address ?? '');
            } catch(InvalidLink $e) {
                $this->_add_to_calendar_link = null;
                \Sentry::captureException($e);
            }
        }

        return $this->_add_to_calendar_link;
    }


    /**
     * Checks if any of the repeat data has changed - including call/start time
     * @todo allow changing the time (not the date) without causing series regeneration
     */
    public function isRepeatDirty(): bool
    {
        return $this->isDirty([
            'call_time',
            'start_date',
            'repeat_until',
            'repeat_frequency_unit',
            'repeat_frequency_amount',
        ]);
    }

    public function createMissingAttendanceRecords(): void
    {
        $this->reconcileAttendanceInvitations();
    }

    /**
     * @param array{response: string, source: string, absent_reason?: string|null} $attributes
     */
    public function recordAttendance(int $membershipId, array $attributes): ?Attendance
    {
        return DB::transaction(function () use ($membershipId, $attributes): ?Attendance {
            $event = self::query()->lockForUpdate()->findOrFail($this->id);

            if ($event->invitations_locked_at === null && ! $event->start_date->isFuture()) {
                $lockedAt = $event->reconcileAttendanceInvitationsInTransaction(false);
                $event->setAttribute('invitations_locked_at', $lockedAt);
            }

            if ($event->invitations_locked_at !== null && ! $event->attendances()
                ->where('membership_id', $membershipId)
                ->exists()) {
                return null;
            }

            return $event->attendances()->updateOrCreate(
                ['membership_id' => $membershipId],
                $attributes,
            );
        });
    }

    public function requiresInvitationProtection(): bool
    {
        return $this->invitations_locked_at !== null || ! $this->start_date->isFuture();
    }

    public function hasProtectedOccurrences(): bool
    {
        return $this->wasProtectedBeforeUpdate() || $this->repeat_children()
            ->where(function (Builder $query): void {
                $query->where('start_date', '<=', now())
                    ->orWhereNotNull('invitations_locked_at');
            })
            ->exists();
    }

    private function wasProtectedBeforeUpdate(): bool
    {
        $originalStartDate = $this->getRawOriginal('start_date');

        return $this->getRawOriginal('invitations_locked_at') !== null
            || ($originalStartDate !== null && Carbon::parse($originalStartDate)->isPast());
    }

    public function ensureRescheduleIsAllowed(): void
    {
        if ($this->isRepeatDirty() && $this->hasProtectedOccurrences()) {
            throw new \BadMethodCallException('To protect attendance data, you cannot reschedule an occurrence that has started or has locked invitations.');
        }
    }

    public function reconcileAttendanceInvitations(bool $historical = false): void
    {
        $lockedAt = DB::transaction(fn (): ?Carbon => $this->reconcileAttendanceInvitationsInTransaction($historical));

        if ($lockedAt !== null) {
            $this->setAttribute('invitations_locked_at', $lockedAt);
        }
    }

    private function reconcileAttendanceInvitationsInTransaction(bool $historical): ?Carbon
    {
        $event = self::query()->lockForUpdate()->findOrFail($this->id);

        if ($event->invitations_locked_at !== null) {
            return null;
        }

        if ($event->isBeforeMembershipHistory() && $historical) {
            $lockedAt = $event->historicalInvitationLockTimestamp();
            $event->forceFill(['invitations_locked_at' => $lockedAt])->saveQuietly();

            return $lockedAt;
        }

        $eligibleMembershipIds = $event->invitationMemberships()->pluck('memberships.id');
        $event->insertMissingAttendanceInvitations($eligibleMembershipIds, $historical);

        if ($event->start_date->isFuture()) {
            $event->removeUnknownIneligibleInvitations($eligibleMembershipIds);

            return null;
        }

        $lockedAt = $historical || $event->end_date->isPast()
            ? $event->historicalInvitationLockTimestamp()
            : now();
        $event->forceFill(['invitations_locked_at' => $lockedAt])->saveQuietly();

        return $lockedAt;
    }

    public function historicalInvitationLockTimestamp(): Carbon
    {
        return $this->end_date->copy();
    }

    /**
     * @param Collection<int, int> $eligibleMembershipIds
     */
    private function insertMissingAttendanceInvitations(Collection $eligibleMembershipIds, bool $historical): void
    {
        $timestamp = now();
        $rows = $eligibleMembershipIds->map(fn (int $membershipId): array => [
            'event_id' => $this->id,
            'membership_id' => $membershipId,
            'response' => 'unknown',
            'source' => $historical ? 'historical-backfill' : null,
            'created_at' => $timestamp,
            'updated_at' => $timestamp,
        ])->all();

        if ($rows !== []) {
            Attendance::query()->insertOrIgnore($rows);
        }
    }

    /**
     * @param Collection<int, int> $eligibleMembershipIds
     */
    private function removeUnknownIneligibleInvitations(Collection $eligibleMembershipIds): void
    {
        $unknownAttendances = $this->attendances()->where('response', '=', 'unknown');

        if ($eligibleMembershipIds->isEmpty()) {
            $unknownAttendances->delete();

            return;
        }

        $unknownAttendances->whereNotIn('membership_id', $eligibleMembershipIds)->delete();
    }

    public function invitationMemberships(): Builder
    {
        if ($this->isBeforeMembershipHistory()) {
            return Membership::query()->whereHas('attendances', fn (Builder $query) => $query
                ->where('event_id', '=', $this->id)
                ->where('response', '!=', 'unknown'));
        }

        return Membership::forEventAt($this, $this->start_date);
    }


    public function scopeDate(Builder $query, string $mode = 'upcoming', Carbon $date = null, Carbon $date2 = null): Builder
    {
        return match ($mode) {
            'all' => $query,
            'after' => $query->where('call_time', '>=', $date),
            'upcoming' => $query->where('call_time', '>=', Carbon::today()),
            'before' => $query->where('call_time', '<=', $date),
            'past' => $query->where('call_time', '<=', Carbon::today()),
            'between' => $query->where('call_time', '>=', $date)->where('call_time', '<=', $date2)
        };
    }
    public function scopeStartsBefore(Builder $query, Carbon|string $date): Builder
    {
        return $query->where('start_date', '<=', $date instanceof Carbon ? $date : Carbon::parse($date));
    }

    public function scopeStartsAfter(Builder $query, Carbon|string $date): Builder
    {
        return $query->where('start_date', '>=', $date instanceof Carbon ? $date : Carbon::parse($date));
    }
}
