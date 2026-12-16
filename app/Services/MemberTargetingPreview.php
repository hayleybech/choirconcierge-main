<?php

namespace App\Services;

use App\Models\Membership;
use Illuminate\Database\Eloquent\Builder;

class MemberTargetingPreview
{
    /**
     * @param array{
     *     audience_type: string,
     *     singer_ids?: array<int, int|string>,
     *     role_ids?: array<int, int|string>,
     *     voice_part_ids?: array<int, int|string>,
     *     singer_statuses?: array<int, string>,
     *     ensemble_ids?: array<int, int|string>
     * } $selections
     * @return Builder<Membership>
     */
    public function eligibleMembers(array $selections): Builder
    {
        $singerIds = $selections['singer_ids'] ?? [];
        $roleIds = $selections['role_ids'] ?? [];
        $voicePartIds = $selections['voice_part_ids'] ?? [];
        $singerStatuses = in_array($selections['audience_type'], ['poll_members', 'event_members'], true)
            ? []
            : ($selections['singer_statuses'] ?? []);
        $ensembleIds = $selections['ensemble_ids'] ?? [];
        $hasTargets = collect([$singerIds, $roleIds, $voicePartIds, $singerStatuses])
            ->contains(fn (array $targets): bool => $targets !== []);

        $query = Membership::query()
            ->whereHas('user')
            ->with([
                'user:id,first_name,last_name',
                'roles:id,name',
                'enrolments.voice_part:id,title,colour',
            ]);

        if ($hasTargets) {
            $query->where(function (Builder $targetQuery) use ($singerIds, $roleIds, $voicePartIds, $singerStatuses): void {
                if ($singerIds !== []) {
                    $targetQuery->orWhereIn('memberships.user_id', $singerIds);
                }

                if ($roleIds !== []) {
                    $targetQuery->orWhere(fn (Builder $query) => $query
                        ->active()
                        ->whereHas('roles', fn (Builder $roleQuery) => $roleQuery
                            ->whereIn('roles.id', $roleIds)));
                }

                if ($voicePartIds !== []) {
                    $targetQuery->orWhere(fn (Builder $query) => $query
                        ->active()
                        ->whereHas('enrolments', fn (Builder $enrolmentQuery) => $enrolmentQuery
                            ->whereIn('enrolments.voice_part_id', $voicePartIds)));
                }

                if ($singerStatuses !== []) {
                    $targetQuery->orWhereHas('status', fn (Builder $statusQuery) => $statusQuery
                        ->whereIn('membership_status.status', $singerStatuses));
                }
            });
        } else {
            $defaultAbility = match ($selections['audience_type']) {
                'folder_viewers' => 'folders_view',
                'folder_editors' => 'folders_update',
                'poll_members', 'event_members', 'song_members' => 'active_members',
                default => null,
            };

            if ($defaultAbility === 'active_members') {
                $query->active();
            } elseif ($defaultAbility === null) {
                $query->whereRaw('1 = 0');
            } else {
                $query->whereHas('roles', fn (Builder $roleQuery) => $roleQuery
                    ->where('name', 'Admin')
                    ->orWhereJsonContains('abilities', $defaultAbility));
            }
        }

        if ($ensembleIds !== []) {
            $query->whereHas('enrolments', fn (Builder $enrolmentQuery) => $enrolmentQuery
                ->whereIn('enrolments.ensemble_id', $ensembleIds));

            if ($hasTargets) {
                $query->active();
            }
        }

        return $query->orderBy('memberships.user_id')->orderBy('memberships.id');
    }
}
