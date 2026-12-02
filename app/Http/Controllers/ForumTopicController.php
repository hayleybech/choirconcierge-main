<?php

namespace App\Http\Controllers;

use App\Enums\SingerStatus;
use App\Models\Ensemble;
use App\Models\ForumCategory;
use App\Models\ForumReaction;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ForumTopicController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', ForumTopic::class);

        $user = request()->user();
        $membershipId = $user->membership->id;
        $options = $this->validatedTopicOptions($request);
        $categories = $this->visibleCategories($user);
        $topicCategories = $categories
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'topics_count' => $category->topics_count,
            ])
            ->values();
        $topicQuery = $options['view'] === 'following'
            ? $user->membership->followedForumTopics()->getQuery()->select('forum_topics.*')
            : ForumTopic::query();
        $topics = $this->orderedTopicQuery($topicQuery
            ->whereIn('forum_category_id', $categories->pluck('id'))
            ->with([
                'authorMembership.user',
                'category',
                'latestReply.authorMembership.user',
                'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                'reactions.membership.user',
            ]), $options['sort'], $options['sortDir'], $options['view'] === 'channels')
            ->get()
            ->map(fn(ForumTopic $topic): array => $this->topicListItem($topic, $membershipId))
            ->when($options['filter'] === 'unread', fn(Collection $topics): Collection => $topics->where('is_unread', true)->values());

        return Inertia::render('Forum/Topics/Index', [
            'category' => null,
            'topicCategories' => $topicCategories,
            'topics' => $topics,
            'canCreateTopic' => $topicCategories->isNotEmpty(),
            'filter' => $options['filter'],
            'view' => $options['view'],
            'sort' => $options['sort'],
            'sortDir' => $options['sortDir'],
            'groupByCategory' => $options['view'] === 'channels',
        ]);
    }

    public function categoryIndex(Request $request, ForumCategory $forumCategory): Response
    {
        $this->authorize('view', $forumCategory);

        $user = request()->user();
        $membershipId = $user->membership->id;
        $options = $this->validatedTopicOptions($request);
        $categories = $this->visibleCategories($user);
        $topics = $this->orderedTopicQuery($forumCategory->topics()->getQuery()
            ->with([
                'authorMembership.user',
                'category',
                'latestReply.authorMembership.user',
                'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                'reactions.membership.user',
            ]), $options['sort'], $options['sortDir'])
            ->get()
            ->map(fn(ForumTopic $topic): array => $this->topicListItem($topic, $membershipId))
            ->when($options['filter'] === 'unread', fn(Collection $topics): Collection => $topics->where('is_unread', true)->values());

        return Inertia::render('Forum/Topics/Index', [
            'category' => $this->categorySidebarData($forumCategory),
            'topicCategories' => $categories
                ->map(fn(ForumCategory $category): array => [
                    'id' => $category->id,
                    'title' => $category->title,
                    'topics_count' => $category->topics_count,
                ])
                ->values(),
            'topics' => $topics,
            'canCreateTopic' => $user->can('create', [ForumTopic::class, $forumCategory]),
            'canManageCategories' => $user->can('create', ForumCategory::class),
            'filter' => $options['filter'],
            'view' => 'latest',
            'sort' => $options['sort'],
            'sortDir' => $options['sortDir'],
            'groupByCategory' => false,
        ]);
    }

    public function create(Request $request, ?ForumCategory $forumCategory = null): Response
    {
        if ($forumCategory) {
            $this->authorize('create', [ForumTopic::class, $forumCategory]);
        } else {
            $this->authorize('viewAny', ForumTopic::class);
        }

        $topicCategories = $this->visibleCategories($request->user())
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'topics_count' => $category->topics_count,
            ])
            ->values();

        abort_if($topicCategories->isEmpty(), 403);

        return Inertia::render('Forum/Topics/Create', [
            'category' => $forumCategory ? ['id' => $forumCategory->id, 'title' => $forumCategory->title] : null,
            'topicCategories' => $topicCategories,
        ]);
    }

    public function store(Request $request, ForumCategory $forumCategory): RedirectResponse
    {
        $this->authorize('create', [ForumTopic::class, $forumCategory]);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:20000'],
        ]);

        $topic = $forumCategory->topics()->create([
            ...$data,
            'membership_id' => $request->user()->membership->id,
        ]);

        return redirect()->route('forum.topics.show', ['forum_topic' => $topic]);
    }

    public function show(int $forumTopic): Response
    {
        $topic = ForumTopic::withTrashed()
            ->with(['category', 'authorMembership.user', 'latestReply', 'reactions.membership.user'])
            ->findOrFail($forumTopic);
        $this->authorize('view', $topic);

        $user = request()->user();
        $topic->reads()->updateOrCreate(
            ['membership_id' => $user->membership->id],
            [
                'last_read_reply_id' => $topic->latestReply?->id,
                'read_at' => now(),
            ]
        );
        $canEditTopic = $user->can('update', $topic);
        $canModerate = $user->can('moderate', $topic);
        $replies = $topic->replies()
            ->withTrashed()
            ->with(['authorMembership.user', 'topic.category', 'reactions.membership.user'])
            ->oldest()
            ->get()
            ->map(function (ForumReply $reply) use ($canModerate, $user): array {
                $bodyHtml = $reply->body_html;
                $canEditReply = $user->can('update', $reply);
                $canRestoreReply = $user->can('restore', $reply);

                if ($reply->trashed() && !$canModerate) {
                    $bodyHtml = '<p>This reply has been removed.</p>';
                }

                return [
                    'id' => $reply->id,
                    'parent_id' => $reply->parent_id,
                    'body_html' => $bodyHtml,
                    'body' => $canEditReply ? $reply->body : null,
                    'author_name' => $reply->authorMembership?->user?->name ?? 'Former member',
                    'author_membership_id' => $reply->authorMembership?->user ? $reply->authorMembership->id : null,
                    'created_at' => $reply->created_at->toIso8601String(),
                    'is_deleted' => $reply->trashed(),
                    'can_edit' => $canEditReply,
                    'can_restore' => $canRestoreReply,
                    'reactions' => $this->reactionsFor($reply, $user->membership->id),
                ];
            });

        return Inertia::render('Forum/Topics/Show', [
            'category' => $topic->category
                ? $this->categorySidebarData($topic->category)
                : ['id' => null, 'title' => null],
            'topic' => [
                'id' => $topic->id,
                'title' => $topic->title,
                'body_html' => $topic->body_html,
                'body' => $canEditTopic ? $topic->body : null,
                'author_name' => $topic->authorMembership?->user?->name ?? 'Former member',
                'author_membership_id' => $topic->authorMembership?->user ? $topic->authorMembership->id : null,
                'author_avatar_url' => $topic->authorMembership?->user?->avatar_url,
                'created_at' => $topic->created_at->toIso8601String(),
                'is_locked' => $topic->is_locked,
                'is_pinned' => $topic->is_pinned,
                'is_deleted' => $topic->trashed(),
                'can_edit' => $canEditTopic,
                'is_following' => $user->membership->forumTopicFollows()->where('forum_topic_id', $topic->id)->exists(),
                'reactions' => $this->reactionsFor($topic, $user->membership->id),
            ],
            'replies' => $replies,
            'canModerate' => $canModerate,
            'canReply' => !$topic->is_locked && !$topic->trashed()
                && $user->can('create', [ForumReply::class, $topic]),
        ]);
    }

    public function edit(ForumTopic $forumTopic): Response
    {
        $this->authorize('update', $forumTopic);
        $forumTopic->load('category');

        return Inertia::render('Forum/Topics/Edit', [
            'category' => [
                'id' => $forumTopic->category->id,
                'title' => $forumTopic->category->title,
            ],
            'topic' => [
                'id' => $forumTopic->id,
                'title' => $forumTopic->title,
                'body' => $forumTopic->body,
            ],
        ]);
    }

    public function update(Request $request, ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('update', $forumTopic);

        $forumTopic->update($request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:20000'],
        ]));

        return redirect()
            ->route('forum.topics.show', ['forum_topic' => $forumTopic])
            ->with(['status' => 'Topic saved.']);
    }

    public function destroy(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('delete', $forumTopic);
        $forumTopic->delete();

        return redirect()
            ->route('forum.categories.topics.index', ['forum_category' => $forumTopic->forum_category_id])
            ->with(['status' => 'Topic removed.']);
    }

    public function restore(int $forumTopic): RedirectResponse
    {
        $topic = ForumTopic::withTrashed()->findOrFail($forumTopic);
        $this->authorize('restore', $topic);
        $topic->restore();

        return back()->with(['status' => 'Topic restored.']);
    }

    public function lock(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('lock', $forumTopic);
        $forumTopic->update(['is_locked' => !$forumTopic->is_locked]);

        return back()->with(['status' => $forumTopic->is_locked ? 'Topic locked.' : 'Topic unlocked.']);
    }

    public function pin(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('pin', $forumTopic);
        $forumTopic->update(['is_pinned' => !$forumTopic->is_pinned]);

        return back()->with(['status' => $forumTopic->is_pinned ? 'Topic pinned.' : 'Topic unpinned.']);
    }

    public function storeReply(Request $request, ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('create', [ForumReply::class, $forumTopic]);

        if ($forumTopic->is_locked) {
            throw ValidationException::withMessages(['topic' => 'This topic is locked.']);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'max:20000'],
            'parent_id' => [
                'nullable',
                'integer',
                Rule::exists('forum_replies', 'id')->where(fn(QueryBuilder $query) => $query
                    ->where('forum_topic_id', $forumTopic->id)
                    ->whereNull('parent_id')
                    ->whereNull('deleted_at')),
            ],
        ]);

        $forumTopic->replies()->create([
            ...$data,
            'membership_id' => $request->user()->membership->id,
        ]);

        return back()->with(['status' => 'Reply posted.']);
    }

    public function updateReply(Request $request, ForumReply $forumReply): RedirectResponse
    {
        $this->authorize('update', $forumReply);
        $forumReply->update($request->validate([
            'body' => ['required', 'string', 'max:20000'],
        ]));

        return back()->with(['status' => 'Reply saved.']);
    }

    public function destroyReply(ForumReply $forumReply): RedirectResponse
    {
        $this->authorize('delete', $forumReply);
        $forumReply->delete();

        return back()->with(['status' => 'Reply removed.']);
    }

    public function restoreReply(int $forumReply): RedirectResponse
    {
        $reply = ForumReply::withTrashed()->findOrFail($forumReply);
        $this->authorize('restore', $reply);
        $reply->restore();

        return back()->with(['status' => 'Reply restored.']);
    }

    /**
     * @return Collection<int, ForumCategory>
     */
    private function visibleCategories(User $user): Collection
    {
        return ForumCategory::query()
            ->visibleTo($user)
            ->withCount('topics')
            ->orderBy('title')
            ->get()
            ->values();
    }

    /**
     * @return array{
     *     id: int,
     *     title: string,
     *     is_choir_wide: bool,
     *     ensembles: array<int, array{id: int, name: string}>,
     *     members: array<int, array{id: int, name: string, avatar_url: string|null}>
     * }
     */
    private function categorySidebarData(ForumCategory $category): array
    {
        $category->loadMissing('ensembles');
        $ensembleIds = $category->ensembles->modelKeys();
        $members = Membership::query()
            ->with('user')
            ->whereHas('status', fn(EloquentBuilder $query): EloquentBuilder => $query
                ->where('status', SingerStatus::MEMBERS->value))
            ->whereHas('user')
            ->when(!$category->is_choir_wide, fn(EloquentBuilder $query): EloquentBuilder => $query
                ->whereHas('enrolments', fn(EloquentBuilder $query): EloquentBuilder => $query
                    ->whereIn('ensemble_id', $ensembleIds)))
            ->get()
            ->map(fn(Membership $membership): array => [
                'id' => $membership->id,
                'name' => $membership->user?->name ?? 'Former member',
                'avatar_url' => $membership->user?->avatar_url,
            ])
            ->sortBy('name')
            ->values()
            ->all();

        return [
            'id' => $category->id,
            'title' => $category->title,
            'is_choir_wide' => $category->is_choir_wide,
            'ensembles' => $category->ensembles
                ->map(fn(Ensemble $ensemble): array => [
                    'id' => $ensemble->id,
                    'name' => $ensemble->name,
                ])
                ->values()
                ->all(),
            'members' => $members,
        ];
    }

    /** @return array{view: string, filter: string, sort: string, sortDir: string} */
    private function validatedTopicOptions(Request $request): array
    {
        $options = $request->validate([
            'view' => ['nullable', 'string', Rule::in(['latest', 'following', 'channels'])],
            'filter' => ['nullable', 'string', Rule::in(['all', 'unread'])],
            'sort' => ['nullable', 'string', Rule::in(['created_at', 'activity'])],
            'sortDir' => ['nullable', 'string', Rule::in(['asc', 'desc'])],
        ]);

        return [
            'view' => $options['view'] ?? 'latest',
            'filter' => $options['filter'] ?? 'all',
            'sort' => $options['sort'] ?? 'created_at',
            'sortDir' => $options['sortDir'] ?? 'desc',
        ];
    }

    private function orderedTopicQuery(
        EloquentBuilder $query,
        string          $sort,
        string          $sortDir,
        bool            $groupByCategory = false
    ): EloquentBuilder
    {
        $topicTable = $query->getModel()->getTable();
        $qualifiedTopicTable = $query->getModel()->getConnection()->getTablePrefix() . $topicTable;

        return $query
            ->when($groupByCategory, fn(EloquentBuilder $query): EloquentBuilder => $query
                ->select($topicTable . '.*')
                ->join('forum_categories as forum_topic_category', 'forum_topic_category.id', '=', 'forum_category_id')
                ->orderBy('forum_topic_category.title'))
            ->withCount('replies')
            ->withMax('replies', 'created_at')
            ->orderByRaw("$qualifiedTopicTable.is_pinned desc")
            ->when(
                $sort === 'activity',
                fn(EloquentBuilder $query): EloquentBuilder => $query->orderByRaw(
                    "COALESCE(replies_max_created_at, $qualifiedTopicTable.created_at) $sortDir"
                ),
                fn(EloquentBuilder $query): EloquentBuilder => $query->orderByRaw(
                    "$qualifiedTopicTable.created_at $sortDir"
                )
            );
    }

    /** @return array<string, mixed> */
    private function topicListItem(ForumTopic $topic, int $membershipId): array
    {
        $author = $topic->authorMembership?->user;
        $latestReplyAuthor = $topic->latestReply?->authorMembership?->user;
        $read = $topic->reads->first();

        return [
            'id' => $topic->id,
            'title' => $topic->title,
            'body_html' => $topic->body_html,
            'created_at' => $topic->created_at->toIso8601String(),
            'category_id' => $topic->category?->id,
            'category_title' => $topic->category?->title,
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

    /** @return array<int, array{emoji: string, count: int, reacted: bool, reactors: array<int, array{id: int, name: string, avatar_url: string}>}> */
    private function reactionsFor(ForumTopic|ForumReply $target, int $membershipId): array
    {
        return $target->reactions
            ->groupBy('emoji')
            ->map(fn(Collection $reactions, string $emoji): array => [
                'emoji' => $emoji,
                'count' => $reactions->count(),
                'reacted' => $reactions->contains('membership_id', $membershipId),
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
            ])
            ->values()
            ->all();
    }
}
