<?php

namespace App\Policies;

use App\Enums\SingerStatus;
use App\Models\ForumCategory;
use App\Models\User;
use App\Services\ForumCategoryAudience;

class ForumCategoryPolicy
{
    public function __construct(private ForumCategoryAudience $audience)
    {
    }

    public function before(User $user, string $ability): ?bool
    {
        if ($user->isSuperAdmin) {
            return true;
        }

        $membership = $user->membership;

        if ($membership?->status?->status !== SingerStatus::MEMBERS) {
            return false;
        }

        if ($membership->hasRole('Admin')) {
            return true;
        }

        return null;
    }

    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /**
     * Determine whether the user can view the model.
     */
    public function view(User $user, ForumCategory $forumCategory): bool
    {
        return $forumCategory->moderators()->where('users.id', $user->getKey())->exists()
            || $this->audience->includesMember($forumCategory, $user);
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user): bool
    {
        return $user->membership->hasAbility('forum_categories_manage');
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, ForumCategory $forumCategory): bool
    {
        return $user->membership->hasAbility('forum_categories_manage');
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, ForumCategory $forumCategory): bool
    {
        return $user->membership->hasAbility('forum_categories_manage');
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, ForumCategory $forumCategory): bool
    {
        return false;
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, ForumCategory $forumCategory): bool
    {
        return false;
    }
}
