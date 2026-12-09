<?php

namespace App\Services;

use App\Models\Event;
use App\Models\ForumCategory;
use App\Models\ForumReaction;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use App\Models\Membership;
use App\Models\Song;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Collection;

class ForumTopicList
{
    public function __construct(private ForumCategoryAudience $categoryAudience)
    {
    }
    /** @return Collection<int, array<string, mixed>> */
    public function attachedTo(Event|Song $attachable, ?User $user): Collection
    {
        $membershipId = $user?->membership?->id;

        if ($user === null || $membershipId === null) {
            return collect();
        }

        return ForumTopic::query()
            ->where('attachable_type', $attachable->getMorphClass())
            ->where('attachable_id', $attachable->getKey())
            ->whereIn('forum_category_id', ForumCategory::query()->visibleTo($user)->select('id'))
            ->with([
                'authorMembership.user',
                'category',
                'attachable' => $this->attachableConstraint($user),
                'latestReply.authorMembership.user',
                'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                'reactions.membership.user',
            ])
            ->withCount('replies')
            ->withMax('replies', 'created_at')
            ->orderByDesc('is_pinned')
            ->orderByRaw('COALESCE(replies_max_created_at, created_at) desc')
            ->get()
            ->map(fn(ForumTopic $topic): array => $this->listItem($topic, $membershipId))
            ->values();
    }

    /** @return Collection<int, ForumCategory> */
    public function visibleCategories(User $user): Collection
    {
        return ForumCategory::query()
            ->visibleTo($user)
            ->withCount('topics')
            ->orderBy('title')
            ->get()
            ->values();
    }

    /** @return Collection<int, array{id: int, title: string, colour: string, topics_count: int}> */
    public function categoryOptions(?User $user): Collection
    {
        if ($user === null || ! $user->can('viewAny', ForumTopic::class)) {
            return collect();
        }

        return $this->visibleCategories($user)
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'colour' => $category->colour,
                'topics_count' => $category->topics_count,
            ])
            ->values();
    }

    public function attachableConstraint(User $user): Closure
    {
        return fn(MorphTo $morphTo) => $morphTo->constrain([
            Song::class => fn(Builder $query): Builder => $query->forEnsembles($user),
            Event::class => fn(Builder $query): Builder => $query->forEnsembles($user),
        ]);
    }

    /** @return array<int, array{id: int, name: string, avatar_url: string|null}> */
    public function mentionableSingers(?User $user, ForumCategory $category): array
    {
        if ($user === null) {
            return [];
        }

        return $this->categoryAudience->membersForCategory($category)
            ->reject(fn(Membership $membership): bool => $membership->user_id === $user->id)
            ->map(fn(Membership $membership): ?array => $membership->user ? [
                'id' => $membership->id,
                'name' => $membership->user->name,
                'avatar_url' => $membership->user->avatar_url,
            ] : null)
            ->filter()
            ->values()
            ->all();
    }

    /** @return array<int, array<int, array{id: int, name: string, avatar_url: string|null}>> */
    public function mentionableSingersByCategory(?User $user): array
    {
        if ($user === null) {
            return [];
        }

        return $this->visibleCategories($user)
            ->mapWithKeys(fn(ForumCategory $category): array => [
                $category->id => $this->mentionableSingers($user, $category),
            ])
            ->all();
    }

    /** @return array<string, mixed> */
    public function listItem(ForumTopic $topic, int $membershipId): array
    {
        $author = $topic->authorMembership?->user;
        $latestReplyAuthor = $topic->latestReply?->authorMembership?->user;
        $read = $topic->reads->first();

        return [
            'id' => $topic->id,
            'title' => $topic->title,
            'attachable' => $this->attachableData($topic->attachable),
            'body_html' => $topic->body_html,
            'created_at' => $topic->created_at->toIso8601String(),
            'category_id' => $topic->category?->id,
            'category_title' => $topic->category?->title,
            'category_colour' => $topic->category?->colour,
            'author_name' => $author?->name ?? 'Former member',
            'author_membership_id' => $author ? $topic->authorMembership?->id : null,
            'author_avatar_url' => $author?->avatar_url,
            'latest_reply' => $topic->latestReply ? [
                'author_name' => $latestReplyAuthor?->name ?? 'Former member',
                'author_membership_id' => $latestReplyAuthor ? $topic->latestReply->authorMembership?->id : null,
                'author_avatar_url' => $latestReplyAuthor?->avatar_url,
                'created_at' => $topic->latestReply->created_at->toIso8601String(),
            ] : null,
            'replies_count' => $topic->replies_count,
            'is_pinned' => $topic->is_pinned,
            'is_unread' => $read === null || ($topic->latestReply !== null && $topic->latestReply->id > (int)$read->last_read_reply_id),
            'reactions' => $this->reactionsFor($topic, $membershipId),
        ];
    }

    /** @return array{id: int, type: 'song'|'event', title: string, start_date?: string|null}|null */
    public function attachableData(?Model $attachable): ?array
    {
        if (!($attachable instanceof Song || $attachable instanceof Event)) {
            return null;
        }

        return [
            'id' => $attachable->id,
            'type' => $attachable instanceof Song ? 'song' : 'event',
            'title' => $attachable->title,
            ...($attachable instanceof Event ? ['start_date' => $attachable->start_date?->toIso8601String()] : []),
        ];
    }

    /** @return array<int, array{emoji: string, count: int, reacted: bool, reaction_id: int|null, reactors: array<int, array{id: int, name: string, avatar_url: string}>}> */
    public function reactionsFor(ForumTopic|ForumReply $target, int $membershipId): array
    {
        return $target->reactions
            ->groupBy('emoji')
            ->map(function (Collection $reactions, string $emoji) use ($membershipId): array {
                $memberReaction = $reactions->firstWhere('membership_id', $membershipId);

                return [
                    'emoji' => $emoji,
                    'count' => $reactions->count(),
                    'reacted' => $memberReaction !== null,
                    'reaction_id' => $memberReaction?->id,
                    'reactors' => $reactions
                        ->map(function (ForumReaction $reaction): ?array {
                            $user = $reaction->membership?->user;

                            return $user ? [
                                'id' => $reaction->membership_id,
                                'name' => $user->name,
                                'avatar_url' => $user->avatar_url,
                            ] : null;
                        })
                        ->filter()
                        ->values()
                        ->all(),
                ];
            })
            ->values()
            ->all();
    }
}