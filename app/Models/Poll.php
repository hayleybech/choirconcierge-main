<?php

namespace App\Models;

use App\Models\Traits\TenantTimezoneDates;
use App\Models\Traits\HasEnsembles;
use App\Models\Traits\HasMemberTargets;
use Database\Factories\PollFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Support\Carbon;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

class Poll extends Model
{
    /** @use HasFactory<PollFactory> */
    use BelongsToTenant, TenantTimezoneDates, HasFactory, HasEnsembles, HasMemberTargets;

    protected $fillable = [
        'title',
        'description',
        'close_at',
        'can_vote_multiple',
        'is_anonymous',
        'is_closed',
        'tenant_id',
    ];

    protected function casts(): array
    {
        return [
            'close_at' => 'datetime',
            'can_vote_multiple' => 'boolean',
            'is_anonymous' => 'boolean',
            'is_closed' => 'boolean',
        ];
    }

    protected function memberTargetModelClass(): string
    {
        return PollMemberTarget::class;
    }

    protected function supportsMemberSingerStatusTargets(): bool
    {
        return false;
    }

    protected function memberTargetTable(): string
    {
        return 'poll_member_targets';
    }

    protected function memberTargetForeignKey(): string
    {
        return 'poll_id';
    }

    public function getCloseAtAttribute(?string $value): ?Carbon
    {
        return $value ? tz_from_utc_to_tenant($value) : null;
    }

    public function setCloseAtAttribute(?string $value): void
    {
        $this->attributes['close_at'] = $value ? tz_from_tenant_to_utc($value) : null;
    }

    public function options(): HasMany
    {
        return $this->hasMany(PollOption::class);
    }

    public function addVotersToOptions(): void
    {
        if ($this->is_anonymous) {
            return;
        }

        $this->loadMissing('options.votes.membership.user');

        $this->options->each(function (PollOption $option): void {
            $option->setAttribute('voters', $option->votes
                ->unique('membership_id')
                ->map(function (PollVote $vote): array {
                    $user = $vote->membership->user;
                    $user->append('avatar_url');

                    return [
                        'id' => $vote->membership_id,
                        'name' => $user->name,
                        'avatar_url' => $user->avatar_url,
                    ];
                })
                ->values());

            $option->unsetRelation('votes');
        });
    }

    public function votes(): HasManyThrough
    {
        return $this->hasManyThrough(PollVote::class, PollOption::class);
    }

    public function getIsClosedAttribute(?bool $value): bool
    {
        if ($value) {
            return true;
        }

        if ($this->close_at && $this->close_at->isPast()) {
            return true;
        }

        return false;
    }

    function setIsClosedAttribute(bool $value): void
    {
        $this->attributes['is_closed'] = $value;
    }
    public function hasVoted(Membership $member): bool
    {
        return $this->votes()->where('membership_id', $member->id)->exists();
    }
}
