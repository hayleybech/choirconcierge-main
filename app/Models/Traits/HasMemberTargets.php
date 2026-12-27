<?php

namespace App\Models\Traits;

use App\Enums\SingerStatus;
use App\Models\Membership;
use App\Models\Role;
use App\Models\User;
use App\Models\VoicePart;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;

trait HasMemberTargets
{
    use SyncsPolymorphicRelationships;

    protected function allowsUntargetedNonMemberAccess(): bool
    {
        return false;
    }

    abstract protected function memberTargetModelClass(): string;

    abstract protected function memberTargetTable(): string;

    abstract protected function memberTargetForeignKey(): string;

    protected function supportsMemberSingerStatusTargets(): bool
    {
        return true;
    }

    public function memberTargets(): HasMany
    {
        return $this->hasMany($this->memberTargetModelClass(), $this->memberTargetForeignKey());
    }

    public function member_users(): MorphToMany
    {
        return $this->morphedByMany(User::class, 'memberable', $this->memberTargetTable(), $this->memberTargetForeignKey());
    }

    public function member_roles(): MorphToMany
    {
        return $this->morphedByMany(Role::class, 'memberable', $this->memberTargetTable(), $this->memberTargetForeignKey());
    }

    public function member_voice_parts(): MorphToMany
    {
        return $this->morphedByMany(VoicePart::class, 'memberable', $this->memberTargetTable(), $this->memberTargetForeignKey());
    }

    public function member_singer_statuses(): HasMany
    {
        return $this->memberTargets()->where('memberable_type', SingerStatus::class);
    }

    public function hasMemberTargets(): bool
    {
        return $this->member_users()->exists()
            || $this->member_roles()->exists()
            || $this->member_voice_parts()->exists()
            || ($this->supportsMemberSingerStatusTargets() && $this->member_singer_statuses()->exists());
    }

    /**
     * @param array{
     *     member_singer_ids?: array<int, int|string>,
     *     member_role_ids?: array<int, int|string>,
     *     member_voice_part_ids?: array<int, int|string>,
     *     member_singer_statuses?: array<int, string>
     * } $targets
     */
    public function syncMemberTargets(array $targets): void
    {
        $this->syncPolymorphicMany($this->memberTargetModelClass(), 'memberTargets', 'memberable', $this->memberTargetForeignKey(), [
            User::class => $targets['member_singer_ids'] ?? [],
            Role::class => $targets['member_role_ids'] ?? [],
            VoicePart::class => $targets['member_voice_part_ids'] ?? [],
            SingerStatus::class => $this->supportsMemberSingerStatusTargets()
                ? ($targets['member_singer_statuses'] ?? [])
                : [],
        ]);
    }

    /**
     * @return array{
     *     member_singer_ids: array<int, int>,
     *     member_role_ids: array<int, int>,
     *     member_voice_part_ids: array<int, int>,
     *     member_singer_statuses: array<int, string>
     * }
     */
    public function memberTargetSelectionValues(): array
    {
        return [
            'member_singer_ids' => $this->member_users()->pluck('users.id')->all(),
            'member_role_ids' => $this->member_roles()->pluck('roles.id')->all(),
            'member_voice_part_ids' => $this->member_voice_parts()->pluck('voice_parts.id')->all(),
            'member_singer_statuses' => $this->supportsMemberSingerStatusTargets()
                ? $this->member_singer_statuses()->pluck('memberable_id')->all()
                : [],
        ];
    }

    public function isTargetedToMembership(Membership $membership): bool
    {
        $loadedTargeting = $this->isTargetedToLoadedMembership($membership);

        if ($loadedTargeting !== null) {
            return $loadedTargeting;
        }

        if (! $this->hasMemberTargets()) {
            return true;
        }

        if ($this->member_users()->whereKey($membership->user_id)->exists()) {
            return true;
        }

        $status = $membership->status?->status;

        if ($status === SingerStatus::MEMBERS) {
            if ($this->member_roles()->whereIn('roles.id', $membership->roles()->select('roles.id'))->exists()) {
                return true;
            }

            if ($this->member_voice_parts()->whereIn('voice_parts.id', $membership->enrolments()->select('enrolments.voice_part_id'))->exists()) {
                return true;
            }
        }

        return $this->supportsMemberSingerStatusTargets()
            && $status !== null
            && $this->member_singer_statuses()->where('memberable_id', $status->value)->exists();
    }

    public function isTargetedToMembershipAt(Membership $membership, Carbon $date): bool
    {
        if (! $this->hasMemberTargets()) {
            return true;
        }

        if ($this->member_users()->whereKey($membership->user_id)->exists()) {
            return true;
        }

        if ($this->member_roles()->whereIn('roles.id', $membership->roles()->select('roles.id'))->exists()) {
            return true;
        }

        if ($this->member_voice_parts()->whereIn('voice_parts.id', $membership->enrolments()->select('enrolments.voice_part_id'))->exists()) {
            return true;
        }

        $status = $membership->statusAt($date);

        return $this->supportsMemberSingerStatusTargets()
            && $status !== null
            && $this->member_singer_statuses()->where('memberable_id', $status->value)->exists();
    }

    private function isTargetedToLoadedMembership(Membership $membership): ?bool
    {
        if (! $this->relationLoaded('member_users')
            || ! $this->relationLoaded('member_roles')
            || ! $this->relationLoaded('member_voice_parts')
            || ($this->supportsMemberSingerStatusTargets() && ! $this->relationLoaded('member_singer_statuses'))
            || ! $membership->relationLoaded('roles')
            || ! $membership->relationLoaded('enrolments')
            || ! $membership->relationLoaded('status')) {
            return null;
        }

        if ($this->member_users->isEmpty()
            && $this->member_roles->isEmpty()
            && $this->member_voice_parts->isEmpty()
            && (! $this->supportsMemberSingerStatusTargets() || $this->member_singer_statuses->isEmpty())) {
            return true;
        }

        if ($this->member_users->contains('id', $membership->user_id)) {
            return true;
        }

        $status = $membership->status?->status;

        if ($status === SingerStatus::MEMBERS) {
            if (collect($membership->roles->modelKeys())->intersect($this->member_roles->modelKeys())->isNotEmpty()) {
                return true;
            }

            if ($membership->enrolments->pluck('voice_part_id')->intersect($this->member_voice_parts->modelKeys())->isNotEmpty()) {
                return true;
            }
        }

        return $this->supportsMemberSingerStatusTargets()
            && $status !== null
            && $this->member_singer_statuses->contains('memberable_id', $status->value);
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if (Gate::forUser($user)->allows('update', $query->getModel())) {
            return $query;
        }

        $membership = $user->membership;

        if ($membership === null) {
            return $query->whereRaw('1 = 0');
        }

        $status = $membership->status?->status;

        if ($status !== SingerStatus::MEMBERS && ! $this->allowsUntargetedNonMemberAccess()) {
            $query->whereDoesntHave('ensembles')
                ->where(function (Builder $targetQuery): void {
                    $targetQuery->whereHas('member_users')
                        ->orWhereHas('member_roles')
                        ->orWhereHas('member_voice_parts');

                    if ($this->supportsMemberSingerStatusTargets()) {
                        $targetQuery->orWhereHas('member_singer_statuses');
                    }
                });
        }

        return $query->where(function (Builder $targetQuery) use ($membership, $status, $user): void {
            $targetQuery->where(function (Builder $emptyTargetQuery): void {
                $emptyTargetQuery->whereDoesntHave('member_users')
                    ->whereDoesntHave('member_roles')
                    ->whereDoesntHave('member_voice_parts');

                if ($this->supportsMemberSingerStatusTargets()) {
                    $emptyTargetQuery->whereDoesntHave('member_singer_statuses');
                }
            })
                ->orWhereHas('member_users', fn (Builder $singerQuery) => $singerQuery
                    ->where('users.id', $user->getKey()));

            if ($status === SingerStatus::MEMBERS) {
                $targetQuery->orWhereHas('member_roles', fn (Builder $roleQuery) => $roleQuery
                    ->whereIn('roles.id', $membership->roles()->select('roles.id')))
                    ->orWhereHas('member_voice_parts', fn (Builder $voicePartQuery) => $voicePartQuery
                        ->whereIn('voice_parts.id', $membership->enrolments()->select('enrolments.voice_part_id')));
            }

            if ($this->supportsMemberSingerStatusTargets() && $status !== null) {
                $targetQuery->orWhereHas('member_singer_statuses', fn (Builder $statusQuery) => $statusQuery
                    ->where('memberable_id', $status->value));
            }
        });
    }

    public function isVisibleTo(User $user): bool
    {
        return static::query()
            ->visibleTo($user)
            ->whereKey($this->getKey())
            ->exists();
    }
}