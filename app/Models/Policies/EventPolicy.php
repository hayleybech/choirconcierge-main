<?php

namespace App\Models\Policies;

use App\Enums\SingerStatus;
use App\Models\Event;
use App\Models\User;
use Illuminate\Auth\Access\HandlesAuthorization;

class EventPolicy
{
    use HandlesAuthorization;

    public function before(User $user, string $ability)
    {
        if( $user->isSuperAdmin)
        {
            return true;
        }

        if (! $user->membership) {
            return false;
        }

        if ($user->membership->hasRole('Admin')) {
            return true;
        }

        return null;
    }

    /**
     * Determine whether the user can view any models.
     *
     * @param User $user
     *
     * @return mixed
     */
    public function viewAny(User $user)
    {
        return $user->membership->hasAbility('events_view');
    }

    /**
     * Determine whether the user can view the model.
     *
     * @param User       $user
     * @param Event $event
     *
     * @return mixed
     */
    public function view(User $user, Event $event)
    {
        if (! $event->isVisibleTo($user)) {
            return false;
        }

        if ($event->ensembles->isNotEmpty() && ! $user->membership->hasAbility('events_update')) {
            if ($user->membership->status?->status !== SingerStatus::MEMBERS) {
                return false;
            }

            $userEnsembles = $user->membership->enrolments->pluck('ensemble_id');
            if ($event->ensembles->pluck('id')->intersect($userEnsembles)->isEmpty()) {
                return false;
            }
        }

        return $user->membership->hasAbility('events_view');
    }

    /**
     * Determine whether the user can create models.
     *
     * @param User  $user
     *
     * @return mixed
     */
    public function create(User $user)
    {
        return $user->membership->hasAbility('events_create');
    }

    /**
     * Determine whether the user can update the model.
     *
     * @param User       $user
     * @param Event $event
     *
     * @return mixed
     */
    public function update(User $user, ?Event $event = null)
    {
        return $user->membership->hasAbility('events_update');
    }

    /**
     * Determine whether the user can delete the model.
     *
     * @param User       $user
     * @param Event $event
     *
     * @return mixed
     */
    public function delete(User $user, ?Event $event = null)
    {
        return $user->membership->hasAbility('events_delete');
    }

    /**
     * Determine whether the user can restore the model.
     *
     * @param User       $user
     * @param Event $event
     *
     * @return mixed
     */
    public function restore(User $user, Event $event)
    {
        return false;
    }

    /**
     * Determine whether the user can permanently delete the model.
     *
     * @param User       $user
     * @param Event $event
     *
     * @return mixed
     */
    public function forceDelete(User $user, Event $event)
    {
        return false;
    }
}
