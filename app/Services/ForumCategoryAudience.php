<?php

namespace App\Services;

use App\Enums\SingerStatus;
use App\Models\ForumCategory;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;

class ForumCategoryAudience
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function validationRules(): array
    {
        return [
            'ensemble_ids' => ['sometimes', 'array'],
            'ensemble_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('ensembles', 'id')->where('tenant_id', tenant('id')),
            ],
            'member_singer_ids' => ['sometimes', 'array'],
            'member_singer_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('memberships', 'user_id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'member_role_ids' => ['sometimes', 'array'],
            'member_role_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('roles', 'id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'member_voice_part_ids' => ['sometimes', 'array'],
            'member_voice_part_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('voice_parts', 'id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'moderator_ids' => ['sometimes', 'array'],
            'moderator_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('memberships', 'user_id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
        ];
    }

    /**
     * @param array{
     *     member_singer_ids?: array<int, int|string>,
     *     member_role_ids?: array<int, int|string>,
     *     member_voice_part_ids?: array<int, int|string>,
     *     ensemble_ids?: array<int, int|string>,
     *     restrict_to_member_targets?: bool,
     *     restrict_to_ensembles?: bool
     * } $selections
     * @return Builder<Membership>
     */
    public function eligibleMembers(array $selections): Builder
    {
        $singerIds = $selections['member_singer_ids'] ?? [];
        $roleIds = $selections['member_role_ids'] ?? [];
        $voicePartIds = $selections['member_voice_part_ids'] ?? [];
        $ensembleIds = $selections['ensemble_ids'] ?? [];
        $hasMemberTargets = $selections['restrict_to_member_targets']
            ?? ($singerIds !== [] || $roleIds !== [] || $voicePartIds !== []);

        $query = Membership::query()
            ->active()
            ->whereHas('user')
            ->with([
                'user:id,first_name,last_name',
                'roles:id,name',
                'enrolments.voice_part:id,title,colour',
            ]);

        if ($hasMemberTargets && $singerIds === [] && $roleIds === [] && $voicePartIds === []) {
            return $query->whereKey([]);
        }

        if ($hasMemberTargets) {
            $query->where(function (Builder $query) use ($singerIds, $roleIds, $voicePartIds): void {
                if ($singerIds !== []) {
                    $query->orWhereIn('memberships.user_id', $singerIds);
                }

                if ($roleIds !== []) {
                    $query->orWhereHas('roles', fn(Builder $roleQuery) => $roleQuery
                        ->whereIn('roles.id', $roleIds));
                }

                if ($voicePartIds !== []) {
                    $query->orWhereHas('enrolments', fn(Builder $enrolmentQuery) => $enrolmentQuery
                        ->whereIn('enrolments.voice_part_id', $voicePartIds));
                }
            });
        }

        if ($selections['restrict_to_ensembles'] ?? false) {
            $query->whereHas('enrolments', fn(Builder $enrolmentQuery) => $enrolmentQuery
                ->whereIn('enrolments.ensemble_id', $ensembleIds));
        }

        return $query->orderBy('memberships.user_id')->orderBy('memberships.id');
    }

    /**
     * @return Collection<int, Membership>
     */
    public function membersForCategory(ForumCategory $category): Collection
    {
        $moderatorUserIds = $category->moderators()->pluck('users.id');
        $moderators = Membership::query()
            ->active()
            ->whereIn('user_id', $moderatorUserIds)
            ->whereHas('user')
            ->with([
                'user:id,first_name,last_name',
                'roles:id,name',
                'enrolments.voice_part:id,title,colour',
            ])
            ->get();

        return $this->eligibleMembers($this->selectionsForCategory($category))
            ->get()
            ->concat($moderators)
            ->unique('id')
            ->sortBy(fn(Membership $membership): string => sprintf(
                '%d-%s',
                $moderatorUserIds->contains($membership->user_id) ? 0 : 1,
                mb_strtolower($membership->user?->name ?? 'Former member'),
            ))
            ->values();
    }

    public function includesMember(ForumCategory $category, User $user): bool
    {
        $membership = $user->membership;

        return $membership !== null
            && $this->eligibleMembers($this->selectionsForCategory($category))
                ->whereKey($membership->getKey())
                ->exists();
    }

    public function visibleCategoriesTo(Builder $query, User $user): Builder
    {
        $membership = $user->membership;

        if ($membership?->status?->status !== SingerStatus::MEMBERS) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->isSuperAdmin || $membership->hasRole('Admin')) {
            return $query;
        }

        return $query->where(function (Builder $query) use ($membership, $user): void {
            $query->whereHas('moderators', fn(Builder $moderatorQuery) => $moderatorQuery
                ->where('users.id', $user->getKey()))
                ->orWhere(function (Builder $audienceQuery) use ($membership, $user): void {
                    $audienceQuery->where(function (Builder $targetQuery) use ($membership, $user): void {
                        $targetQuery->whereDoesntHave('members')
                            ->orWhereHas('member_users', fn(Builder $singerQuery) => $singerQuery
                                ->where('users.id', $user->getKey()))
                            ->orWhereHas('member_roles', fn(Builder $roleQuery) => $roleQuery
                                ->whereIn('roles.id', $membership->roles()->select('roles.id')))
                            ->orWhereHas('member_voice_parts', fn(Builder $voicePartQuery) => $voicePartQuery
                                ->whereIn('voice_parts.id', $membership->enrolments()->select('enrolments.voice_part_id')));
                    })->where(function (Builder $ensembleQuery) use ($membership): void {
                        $ensembleQuery->where('is_choir_wide', true)
                            ->orWhereHas('ensembles', fn(Builder $channelEnsembleQuery) => $channelEnsembleQuery
                                ->whereIn('ensembles.id', $membership->enrolments()->select('enrolments.ensemble_id')));
                    });
                });
        });
    }

    /**
     * @return array{
     *     member_singer_ids: array<int, int>,
     *     member_role_ids: array<int, int>,
     *     member_voice_part_ids: array<int, int>,
     *     ensemble_ids: array<int, int>,
     *     restrict_to_member_targets: bool,
     *     restrict_to_ensembles: bool
     * }
     */
    private function selectionsForCategory(ForumCategory $category): array
    {
        return [
            'member_singer_ids' => $category->member_users()->pluck('users.id')->all(),
            'member_role_ids' => $category->member_roles()->pluck('roles.id')->all(),
            'member_voice_part_ids' => $category->member_voice_parts()->pluck('voice_parts.id')->all(),
            'ensemble_ids' => $category->ensembles()->pluck('ensembles.id')->all(),
            'restrict_to_member_targets' => $category->members()->exists(),
            'restrict_to_ensembles' => ! $category->is_choir_wide,
        ];
    }
}
