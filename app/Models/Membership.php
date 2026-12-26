<?php

namespace App\Models;

use App\Enums\SingerStatus;
use App\Models\Traits\TenantTimezoneDates;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

/**
 * Class Membership
 *
 * Columns
 * @property int $id
 * @property bool $onboarding_enabled
 * @property string $reason_for_joining
 * @property string $referrer
 * @property string $membership_details
 * @property Carbon $created_at
 * @property Carbon $updated_at
 * @property Carbon $deleted_at
 * @property Carbon $joined_at
 * @property Carbon $paid_until
 *
 * Relationships
 * @property Collection<Task> $tasks
 * @property Placement $placement
 * @property MembershipStatus $status
 * @property Collection<MembershipStatus> $statuses
 * @property Collection<Enrolment> $enrolments
 * @property User $user
 * @property Collection<RiserStack> $riser_stacks
 * @property Collection<Rsvp> $rsvps
 * @property Collection<Attendance> $attendances
 * @property Collection<Role> $roles
 * @property Collection<Song> $songs
 * @property Collection<CustomField> $custom_fields
 *
 * Attributes
 * @property Carbon $memberversary
 * @property boolean $fee_status
 *
 * Dynamic
 * @property string $name
 * @property int $age
 */
class Membership extends Model
{
    use Notifiable, BelongsToTenant, SoftDeletes, TenantTimezoneDates, HasFactory;

    protected $fillable = [
        'user_id',
        'onboarding_enabled',
        'reason_for_joining',
        'referrer',
        'membership_details',
        'joined_at',
        'paid_until',
    ];

    protected $with = ['status'];

    public $casts = ['updated_at' => 'datetime', 'created_at' => 'datetime', 'joined_at' => 'datetime', 'paid_until' => 'datetime'];

    protected $appends = [];

    public $notify_channels = ['mail'];

    public static function create(array $attributes = [])
    {
        /** @var Membership $singer */
        $singer = static::query()->create($attributes);

        // Sync roles
        $singer_roles = $attributes['user_roles'] ?? [];
        $singer_roles[] = Role::firstWhere('name', 'User')->id;
        $singer->roles()->sync($singer_roles);
        $singer->save();

        return $singer;
    }

    public function update(array $attributes = [], array $options = [])
    {
        parent::update($attributes, $options);

        // Sync roles
        if (isset($attributes['user_roles'])) {
            $singer_roles = $attributes['user_roles'] ?? [];
            $singer_roles[] = Role::firstWhere('name', 'User')->id;
            $this->roles()->sync($singer_roles);
        }
        $this->save();

        return true;
    }

    public function initOnboarding(): void
    {
        if (!$this->onboarding_enabled) {
            return;
        }
        $tasks = Task::all();
        $this->tasks()->attach($tasks);
    }

    /*
     * Get tasks for this singer
     */
    public function tasks(): BelongsToMany
    {
        return $this->belongsToMany(Task::class, 'memberships_tasks')
            ->withPivot('completed')
            ->withTimestamps();
    }

    public function placement(): HasOne
    {
        return $this->hasOne(Placement::class);
    }

    public function status(): HasOne
    {
        return $this->hasOne(MembershipStatus::class)->latestOfMany();
    }

    public function statuses(): HasMany
    {
        return $this->hasMany(MembershipStatus::class);
    }

    /**
     * Get the status this membership had at the given moment, based on its status history.
     */
    public function statusAt(Carbon $date): ?SingerStatus
    {
        return $this->statuses
            ->filter(fn (MembershipStatus $status) => Carbon::parse(
                $status->getRawOriginal('created_at'),
                'UTC',
            )->lte($date->copy()->utc()))
            ->sortBy(fn (MembershipStatus $status) => [
                $status->getRawOriginal('created_at'),
                $status->getKey(),
            ])
            ->last()
            ?->status;
    }

    public function wasActiveAt(Carbon $date): bool
    {
        return $this->statusAt($date) === SingerStatus::MEMBERS;
    }

    public function enrolments(): HasMany
    {
        return $this->hasMany(Enrolment::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function riser_stacks(): BelongsToMany
    {
        return $this->belongsToMany(RiserStack::class, 'riser_stack_membership')
            ->as('position')
            ->withPivot('row', 'column');
    }

    public function rsvps(): HasMany
    {
        return $this->hasMany(Rsvp::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'memberships_roles');
    }

    public function songs(): BelongsToMany
    {
        return $this->belongsToMany(Song::class)
            ->withPivot(['status'])
            ->using(LearningStatus::class)
            ->as('learning')
            ->withTimestamps();
    }

    public function customFields(): BelongsToMany
    {
        return $this->belongsToMany(CustomField::class, 'custom_field_entries')
            ->withPivot(['id', 'value'])
            ->as('entry')
            ->using(CustomFieldEntry::class)
            ->withTimestamps();
    }

    public function getAge(): int
    {
        if (isset($this->user->dob)) {
            return date_diff(date_create($this->user->dob), date_create('now'))->y;
        }

        return 0;
    }

    public function getUserAvatarThumbUrlAttribute()
    {
        return $this->user->getFirstMediaUrl('avatar', 'thumb');
    }

    public function getMemberversaryAttribute(): Carbon
    {
        return $this->joined_at->copy()->year(now()->year);
    }

    public function feeStatus(): Attribute
    {
        return Attribute::make(
            get: fn($value, $attributes) => match (true) {
                !isset($attributes['paid_until']) => 'unknown',
                Carbon::make($attributes['paid_until'])->isPast() => 'expired',
                Carbon::make($attributes['paid_until'])->between(now(), now()->addMonth()) => 'expires-soon',
                default => 'paid',
            }
        );
    }

    public function scopeEmptyDobs(Builder $query): Builder
    {
        return $query
            ->whereHas('status', static function (Builder $query) {
                return $query->whereIn('status', [SingerStatus::MEMBERS->value, SingerStatus::PROSPECTS->value]);
            })
            ->whereHas('user', static function (Builder $query) {
                return $query->whereNull('dob');
            });
    }

    public function scopeMemberversaries(Builder $query): Builder
    {
        return $query
            ->selectRaw('
                    DATE_ADD(
                        joined_at,
                        INTERVAL IF(
                            DATE_FORMAT(joined_at, "%m-%d") >= DATE_FORMAT(CURDATE(), "%m-%d"),
                            YEAR(CURDATE()) - YEAR(joined_at),
                            YEAR(CURDATE()) - YEAR(joined_at) + 1
                        ) YEAR
                    ) AS upcoming_memberversary
                ')
            ->havingBetween('upcoming_memberversary', [
                DB::raw('CURDATE()'),
                DB::raw('DATE_ADD(CURDATE(), INTERVAL 30 DAY)')
            ]);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereHas('status', static function (Builder $query) {
            $query->where('status', '=', SingerStatus::MEMBERS->value);
        });
    }

    /**
     * Memberships whose status at the given moment was "Members", based on their status history.
     */
    public function scopeActiveAt(Builder $query, Carbon $date): Builder
    {
        $date = $date->copy()->utc();

        return $query->whereHas('statuses', function (Builder $query) use ($date) {
            $query->where('status', '=', SingerStatus::MEMBERS->value)
                ->where('created_at', '<=', $date)
                ->whereNotExists(fn (\Illuminate\Database\Query\Builder $query) => $query
                    ->from('membership_status as later')
                    ->whereColumn('later.membership_id', 'membership_status.membership_id')
                    ->where('later.created_at', '<=', $date)
                    ->where(fn (\Illuminate\Database\Query\Builder $query) => $query
                        ->whereColumn('later.created_at', '>', 'membership_status.created_at')
                        ->orWhere(fn (\Illuminate\Database\Query\Builder $query) => $query
                            ->whereColumn('later.created_at', '=', 'membership_status.created_at')
                            ->whereColumn('later.id', '>', 'membership_status.id')
                        )
                    )
                );
        });
    }

    public function scopeForEvent(Builder $query, Event $event): Builder
    {
        return $query
            ->when($event->ensembles()->exists(), fn (Builder $query) => $query->whereHas('enrolments', fn (Builder $enrolmentQuery) => $enrolmentQuery
                ->whereIn('enrolments.ensemble_id', $event->ensembles()->select('ensembles.id'))))
            ->forMemberTargets($event);
    }

    public function scopeForEventAt(Builder $query, Event $event, Carbon $date): Builder
    {
        return $query
            ->when($event->ensembles()->exists(), fn (Builder $query) => $query->whereHas('enrolments', fn (Builder $enrolmentQuery) => $enrolmentQuery
                ->whereIn('enrolments.ensemble_id', $event->ensembles()->select('ensembles.id'))))
            ->forMemberTargetsAt($event, $date)
            ->activeAt($date);
    }

    public function scopeEligibleForEvent(Builder $query, Event $event): Builder
    {
        return $query
            ->forEvent($event)
            ->when($event->ensembles()->exists(), fn (Builder $query) => $query->active());
    }

    public function scopeForMemberTargets(Builder $query, Event $event): Builder
    {
        return $query->when($event->hasMemberTargets(), fn (Builder $query) => $query->where(function (Builder $targetQuery) use ($event): void {
                $targetQuery->whereIn('memberships.user_id', $event->member_users()->select('users.id'))
                    ->orWhere(fn (Builder $query) => $query->active()->whereHas('roles', fn (Builder $roleQuery) => $roleQuery
                        ->whereIn('roles.id', $event->member_roles()->select('roles.id'))))
                    ->orWhere(fn (Builder $query) => $query->active()->whereHas('enrolments', fn (Builder $enrolmentQuery) => $enrolmentQuery
                        ->whereIn('enrolments.voice_part_id', $event->member_voice_parts()->select('voice_parts.id'))));
            }));
    }

    public function scopeForMemberTargetsAt(Builder $query, Event $event, Carbon $date): Builder
    {
        return $query->when($event->hasMemberTargets(), fn (Builder $query) => $query->where(function (Builder $targetQuery) use ($event): void {
            $targetQuery->whereIn('memberships.user_id', $event->member_users()->select('users.id'))
                ->orWhereHas('roles', fn (Builder $roleQuery) => $roleQuery
                    ->whereIn('roles.id', $event->member_roles()->select('roles.id')))
                ->orWhereHas('enrolments', fn (Builder $enrolmentQuery) => $enrolmentQuery
                    ->whereIn('enrolments.voice_part_id', $event->member_voice_parts()->select('voice_parts.id')));
        }));
    }

    /**
     * Memberships considered for attendance at the given event.
     *
     * Before membership status history was tracked, that's anyone whose attendance was recorded for the event.
     * Afterwards, it's anyone who was an active member (of the event's ensembles) at the time.
     */
    public function scopeConsideredForEvent(Builder $query, Event $event): Builder
    {
        if ($event->invitations_locked_at !== null) {
            return $query->whereHas('attendances', fn (Builder $query) => $query
                ->where('event_id', '=', $event->id));
        }

        if ($event->isBeforeMembershipHistory()) {
            return $query
                ->whereHas('attendances', fn (Builder $query) => $query
                    ->where('event_id', '=', $event->id)
                    ->where('response', '!=', 'unknown'));
        }

        return $query->forEventAt($event, $event->start_date);
    }

    /**
     * Same as the consideredForEvent scope, but using loaded statuses, enrolments and attendances.
     */
    public function isConsideredForEvent(Event $event): bool
    {
        if ($event->invitations_locked_at !== null) {
            return $this->attendances->contains('event_id', $event->id);
        }

        if ($event->isBeforeMembershipHistory()) {
            return $this->attendances
                ->where('event_id', $event->id)
                ->where('response', '!=', 'unknown')
                ->isNotEmpty();
        }

        return $this->wasActiveAt($event->start_date)
            && ($event->ensembles->isEmpty()
                || $this->enrolments->whereIn('ensemble_id', $event->ensembles->pluck('id'))->isNotEmpty())
            && $event->isTargetedToMembershipAt($this, $event->start_date);
    }

    public function scopeRole(Builder $query, string $roleName): Builder
    {
        return $query->whereHas('roles', static function (Builder $query) use ($roleName) {
            $query->where('name', '=', $roleName);
        });
    }

    public function scopeForEnsembles(Builder $query): Builder
    {
        if (Ensemble::count() <= 1) {
            return $query;
        }

        if (!auth()->user()?->membership) {
            return $query;
        }

        if (auth()->user()->membership->hasAbility('singers_update')) {
            return $query;
        }

        $userEnsembleIds = auth()->user()->membership->enrolments->pluck('ensemble_id');

        return $query->whereHas('enrolments', function (Builder $query) use ($userEnsembleIds) {
            $query->whereIn('ensemble_id', $userEnsembleIds);
        });
    }

    public function canSee(Membership $other): bool
    {
        if ($this->is($other)) {
            return true;
        }

        if ($this->hasAbility('singers_update')) {
            return true;
        }

        if (Ensemble::count() <= 1) {
            return true;
        }

        return $this->enrolments->pluck('ensemble_id')
            ->intersect($other->enrolments->pluck('ensemble_id'))
            ->isNotEmpty();
    }

    public function hasAbility(string $ability): bool
    {
        return $this->roles->contains(fn(Role $role) => collect($role->abilities)->contains($ability));
    }

    public function forumTopicFollows(): HasMany
    {
        return $this->hasMany(ForumTopicFollow::class);
    }

    public function followedForumTopics(): BelongsToMany
    {
        return $this->belongsToMany(ForumTopic::class, 'forum_topic_follows', 'membership_id', 'forum_topic_id')
            ->withTimestamps();
    }

    /**
     * Find out if the Singer a specific role
     *
     * @param string $check
     * @return bool
     */
    public function hasRole(string $check): bool
    {
        return $this->roles->pluck('name')->contains($check);
    }

    /**
     * Find out if the Singer is an employee (if they have any roles)
     *
     * @return bool
     */
    public function isEmployee(): bool
    {
        return $this->roles->isNotEmpty();
    }
}
