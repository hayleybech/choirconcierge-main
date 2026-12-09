<?php

namespace App\Policies;

use App\Enums\SingerStatus;
use App\Models\ForumCategory;
use App\Models\ForumTopic;
use App\Models\User;

class ForumTopicPolicy
{
    public function before(User $user, string $ability): ?bool
    {
        if ($user->isSuperAdmin) {
            if ($ability === 'update') {
                return null;
            }

            return true;
        }

        $membership = $user->membership;

        if ($membership?->status?->status !== SingerStatus::MEMBERS) {
            return false;
        }

        if ($membership->hasRole('Admin')) {
            return $ability === 'update' ? null : true;
        }

        return null;
    }

    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, ForumTopic $forumTopic): bool
    {
        if ($forumTopic->trashed()) {
            return $this->canModerate($user, $forumTopic);
        }

        $category = $forumTopic->category;

        return $this->canModerate($user, $forumTopic) || ($category && $user->can('view', $category));
    }

    public function create(User $user, ForumCategory $forumCategory): bool
    {
        return $user->can('view', $forumCategory);
    }

    public function update(User $user, ForumTopic $forumTopic): bool
    {
        return ! $forumTopic->trashed()
            && $forumTopic->membership_id === $user->membership->id
            && $user->can('view', $forumTopic);
    }

    public function delete(User $user, ForumTopic $forumTopic): bool
    {
        return ! $forumTopic->trashed()
            && ($this->canModerate($user, $forumTopic)
                || ($forumTopic->membership_id === $user->membership->id && $user->can('view', $forumTopic)));
    }

    public function restore(User $user, ForumTopic $forumTopic): bool
    {
        return $forumTopic->trashed() && $this->canModerate($user, $forumTopic);
    }

    public function moderate(User $user, ForumTopic $forumTopic): bool
    {
        return $this->canModerate($user, $forumTopic);
    }

    public function lock(User $user, ForumTopic $forumTopic): bool
    {
        return ! $forumTopic->trashed() && $this->canModerate($user, $forumTopic);
    }

    public function pin(User $user, ForumTopic $forumTopic): bool
    {
        return ! $forumTopic->trashed() && $this->canModerate($user, $forumTopic);
    }

    private function canModerate(User $user, ForumTopic $forumTopic): bool
    {
        return ForumCategory::query()
            ->whereKey($forumTopic->forum_category_id)
            ->whereHas('moderators', fn($query) => $query->where('users.id', $user->getKey()))
            ->exists();
    }
}
