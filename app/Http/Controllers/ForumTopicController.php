<?php

namespace App\Http\Controllers;

use App\Http\Requests\ForumTopicIndexRequest;
use App\Http\Requests\SaveForumTopicRequest;
use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\ForumCategory;
use App\Models\ForumReaction;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use App\Models\Membership;
use App\Models\Role;
use App\Models\User;
use App\Models\VoicePart;
use App\Services\ForumCategoryAudience;
use App\Services\ForumTopicList;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class ForumTopicController extends Controller
{
    public function __construct(
        private ForumTopicList $forumTopicList,
        private ForumCategoryAudience $forumCategoryAudience,
    )
    {
    }

    public function index(ForumTopicIndexRequest $request, ?ForumCategory $forumCategory = null): Response
    {
        if ($forumCategory) {
            return $this->categoryTopicsIndex($request, $forumCategory);
        }

        $membershipId = request()->user()->membership->id;
        $options = $request->topicOptions();
        $categories = $this->forumTopicList->visibleCategories(request()->user());
        $topicCategories = $categories
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'colour' => $category->colour,
                'description' => $category->description,
                'topics_count' => $category->topics_count,
            ])
            ->values();
        $topicQuery = $options['view'] === 'following'
            ? request()->user()->membership->followedForumTopics()->getQuery()->select('forum_topics.*')
            : ForumTopic::query();
        $topics = $this->orderedTopicQuery($this->filterTopicsBySearch($topicQuery, $options['search'])
            ->whereIn('forum_category_id', $categories->pluck('id'))
            ->when(
                $options['author'] !== null,
                fn(EloquentBuilder $query): EloquentBuilder => $query->whereHas(
                    'authorMembership',
                    fn(EloquentBuilder $authorQuery): EloquentBuilder => $authorQuery->where('user_id', $options['author'])
                )
            )
            ->with([
                'authorMembership.user',
                'category',
                'attachable' => $this->forumTopicList->attachableConstraint($request->user()),
                'latestReply.authorMembership.user',
                'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                'reactions.membership.user',
            ]), $options['sort'], $options['sortDir'], $options['view'] === 'channels')
            ->get()
            ->map(fn(ForumTopic $topic): array => $this->forumTopicList->listItem($topic, $membershipId))
            ->when($options['filter'] === 'unread', fn(Collection $topics): Collection => $topics->where('is_unread', true)->values());

        $latestPinnedTopic = in_array($options['view'], ['latest', 'channels'], true)
            ? ForumTopic::query()
                ->whereIn('forum_category_id', $categories->pluck('id'))
                ->where('is_pinned', true)
                ->with([
                    'authorMembership.user',
                    'category',
                    'attachable' => $this->forumTopicList->attachableConstraint($request->user()),
                    'latestReply.authorMembership.user',
                    'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                    'reactions.membership.user',
                ])
                ->latest()
                ->first()
            : null;

        return Inertia::render('Forum/Topics/Index', [
            'category' => null,
            'topicCategories' => $topicCategories,
            'topics' => $topics,
            'canCreateTopic' => $topicCategories->isNotEmpty(),
            'filter' => $options['filter'],
            'search' => $options['search'],
            'author' => $options['author'] ?? '',
            'selectedAuthor' => $this->selectedTopicAuthor($options['author']),
            'latestPinnedTopic' => $latestPinnedTopic ? $this->forumTopicList->listItem($latestPinnedTopic, $membershipId) : null,
            'view' => $options['view'],
            'sort' => $options['sort'],
            'sortDir' => $options['sortDir'],
            'groupByCategory' => $options['view'] === 'channels',
        ]);
    }

    private function categoryTopicsIndex(ForumTopicIndexRequest $request, ForumCategory $forumCategory): Response
    {
        $this->authorize('view', $forumCategory);

        $membershipId = request()->user()->membership->id;
        $options = $request->topicOptions();
        $topics = $this->orderedTopicQuery($this->filterTopicsBySearch($forumCategory->topics()->getQuery(), $options['search'])
            ->when(
                $options['author'] !== null,
                fn(EloquentBuilder $query): EloquentBuilder => $query->whereHas(
                    'authorMembership',
                    fn(EloquentBuilder $authorQuery): EloquentBuilder => $authorQuery->where('user_id', $options['author'])
                )
            )
            ->with([
                'authorMembership.user',
                'category',
                'attachable' => $this->forumTopicList->attachableConstraint($request->user()),
                'latestReply.authorMembership.user',
                'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                'reactions.membership.user',
            ]), $options['sort'], $options['sortDir'])
            ->get()
            ->map(fn(ForumTopic $topic): array => $this->forumTopicList->listItem($topic, $membershipId))
            ->when($options['filter'] === 'unread', fn(Collection $topics): Collection => $topics->where('is_unread', true)->values());

        return Inertia::render('Forum/Topics/Index', [
            'category' => $this->categorySidebarData($forumCategory),
            'topicCategories' => $this->forumTopicList->visibleCategories(request()->user())
                ->map(fn(ForumCategory $category): array => [
                    'id' => $category->id,
                    'title' => $category->title,
                    'colour' => $category->colour,
                    'description' => $category->description,
                    'topics_count' => $category->topics_count,
                ])
                ->values(),
            'topics' => $topics,
            'canCreateTopic' => request()->user()->can('create', [ForumTopic::class, $forumCategory]),
            'canManageCategories' => request()->user()->can('create', ForumCategory::class),
            'filter' => $options['filter'],
            'search' => $options['search'],
            'author' => $options['author'] ?? '',
            'selectedAuthor' => $this->selectedTopicAuthor($options['author']),
            'view' => 'latest',
            'sort' => $options['sort'],
            'sortDir' => $options['sortDir'],
            'groupByCategory' => false,
        ]);
    }

    public function create(Request $request, ForumCategory $forumCategory): Response
    {
        $this->authorize('create', [ForumTopic::class, $forumCategory]);

        $topicCategories = $this->forumTopicList->categoryOptions($request->user());

        abort_if($topicCategories->isEmpty(), 403);

        return Inertia::render('Forum/Topics/Create', [
            'category' => [
                'id' => $forumCategory->id,
                'title' => $forumCategory->title,
                'colour' => $forumCategory->colour,
            ],
            'topicCategories' => $topicCategories,
            'mentionableSingers' => $this->forumTopicList->mentionableSingers($request->user(), $forumCategory),
        ]);
    }

    public function createGlobal(Request $request): Response
    {
        $this->authorize('viewAny', ForumTopic::class);

        $topicCategories = $this->forumTopicList->categoryOptions($request->user());

        abort_if($topicCategories->isEmpty(), 403);

        return Inertia::render('Forum/Topics/Create', [
            'category' => null,
            'topicCategories' => $topicCategories,
            'mentionableSingersByCategory' => $this->forumTopicList->mentionableSingersByCategory($request->user()),
        ]);
    }

    public function store(SaveForumTopicRequest $request, ForumCategory $forumCategory): RedirectResponse
    {
        $topic = $forumCategory->topics()->create([
            ...$request->safe()->only(['title', 'body']),
            'membership_id' => $request->user()->membership->id,
        ]);
        $topic->attachable()->associate($request->attachable());
        $topic->save();

        return redirect()->route('forum.topics.show', ['forum_topic' => $topic]);
    }

    public function show(Request $request, int $forumTopic): Response
    {
        $topic = ForumTopic::withTrashed()
            ->with([
                'category',
                'attachable' => $this->forumTopicList->attachableConstraint($request->user()),
                'authorMembership.user',
                'latestReply',
                'reactions.membership.user',
            ])
            ->findOrFail($forumTopic);
        $this->authorize('view', $topic);

        $followId = request()->user()->membership->forumTopicFollows()
            ->where('forum_topic_id', $topic->id)
            ->value('id');
        $topic->reads()->updateOrCreate(
            ['membership_id' => request()->user()->membership->id],
            [
                'last_read_reply_id' => $topic->latestReply?->id,
                'read_at' => now(),
            ]
        );
        return Inertia::render('Forum/Topics/Show', [
            'category' => $topic->category
                ? $this->categorySidebarData($topic->category)
                : ['id' => null, 'title' => null],
            'topic' => [
                'id' => $topic->id,
                'title' => $topic->title,
                'body_html' => $topic->body_html,
                'body' => request()->user()->can('update', $topic) ? $topic->body : null,
                'attachable' => $this->forumTopicList->attachableData($topic->attachable),
                'author_name' => $topic->authorMembership?->user?->name ?? 'Former member',
                'author_membership_id' => $topic->authorMembership?->user ? $topic->authorMembership->id : null,
                'author_avatar_url' => $topic->authorMembership?->user?->avatar_url,
                'created_at' => $topic->created_at->toIso8601String(),
                'is_locked' => $topic->is_locked,
                'is_pinned' => $topic->is_pinned,
                'is_deleted' => $topic->trashed(),
                'can_edit' => request()->user()->can('update', $topic),
                'is_following' => $followId !== null,
                'follow_id' => $followId,
                'reactions' => $this->forumTopicList->reactionsFor($topic, request()->user()->membership->id),
            ],
            'replies' => $topic->replies()
                ->withTrashed()
                ->with(['authorMembership.user', 'topic.category', 'reactions.membership.user'])
                ->oldest()
                ->get()
                ->map(fn(ForumReply $reply) => [
                    'id' => $reply->id,
                    'parent_id' => $reply->parent_id,
                    'body_html' => ($reply->trashed() && !request()->user()->can('moderate', $topic)) ? '<p>This reply has been removed.</p>' : $reply->body_html,
                    'body' => request()->user()->can('update', $reply) ? $reply->body : null,
                    'author_name' => $reply->authorMembership?->user?->name ?? 'Former member',
                    'author_membership_id' => $reply->authorMembership?->user ? $reply->authorMembership->id : null,
                    'created_at' => $reply->created_at->toIso8601String(),
                    'is_deleted' => $reply->trashed(),
                    'can_edit' => request()->user()->can('update', $reply),
                    'can_remove' => request()->user()->can('delete', $reply),
                    'can_restore' => request()->user()->can('restore', $reply),
                    'reactions' => $this->forumTopicList->reactionsFor($reply, request()->user()->membership->id),
                ]),
            'canModerate' => request()->user()->can('moderate', $topic),
            'mentionableSingers' => $this->forumTopicList->mentionableSingers(request()->user(), $topic->category),
            'canReply' => !$topic->is_locked && !$topic->trashed()
                && request()->user()->can('create', [ForumReply::class, $topic]),
        ]);
    }

    public function edit(Request $request, ForumTopic $forumTopic): Response
    {
        $this->authorize('update', $forumTopic);
        $forumTopic->load([
            'category',
            'attachable' => $this->forumTopicList->attachableConstraint($request->user()),
        ]);

        return Inertia::render('Forum/Topics/Edit', [
            'category' => [
                'id' => $forumTopic->category->id,
                'title' => $forumTopic->category->title,
            ],
            'topic' => [
                'id' => $forumTopic->id,
                'title' => $forumTopic->title,
                'body' => $forumTopic->body,
                'attachable' => $this->forumTopicList->attachableData($forumTopic->attachable),
            ],
            'mentionableSingers' => $this->forumTopicList->mentionableSingers($request->user(), $forumTopic->category),
        ]);
    }

    public function update(SaveForumTopicRequest $request, ForumTopic $forumTopic): RedirectResponse
    {
        $forumTopic->fill($request->safe()->only(['title', 'body']));
        $forumTopic->attachable()->associate($request->attachable());
        $forumTopic->save();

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
        $forumTopic->update(['is_locked' => true]);

        return back()->with(['status' => 'Topic locked.']);
    }

    public function unlock(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('lock', $forumTopic);
        $forumTopic->update(['is_locked' => false]);

        return back()->with(['status' => 'Topic unlocked.']);
    }

    public function pin(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('pin', $forumTopic);
        $forumTopic->update(['is_pinned' => true]);

        return back()->with(['status' => 'Topic pinned.']);
    }

    public function unpin(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('pin', $forumTopic);
        $forumTopic->update(['is_pinned' => false]);

        return back()->with(['status' => 'Topic unpinned.']);
    }



    /**
     * @return array{
     *     id: int,
     *     title: string,
     *     colour: string,
     *     description: string|null,
     *     is_choir_wide: bool,
     *     ensembles: array<int, array{id: int, name: string}>,
     *     available_to_all: bool,
     *     available_filters: array<int, array{id: string, label: string}>,
     *     members: array<int, array{id: int, name: string, avatar_url: string|null, is_moderator: bool, roles: array<int, array{id: int, name: string}>, voice_parts: array<int, array{id: int|null, title: string, colour: string|null}>}>
     * }
     */
    private function categorySidebarData(ForumCategory $category): array
    {
        $category->loadMissing(['ensembles', 'member_users', 'member_roles', 'member_voice_parts', 'moderators']);
        $hasMemberTargets = $category->members()->exists();

        return [
            'id' => $category->id,
            'title' => $category->title,
            'colour' => $category->colour,
            'description' => $category->description,
            'is_choir_wide' => $category->is_choir_wide,
            'available_to_all' => $category->is_choir_wide && !$hasMemberTargets,
            'available_filters' => collect()
                ->when(!$category->is_choir_wide, fn(Collection $filters): Collection => $filters->concat(
                    $category->ensembles->map(fn(Ensemble $ensemble): array => [
                        'id' => 'ensemble-' . $ensemble->id,
                        'label' => 'Ensemble: ' . $ensemble->name,
                    ])
                ))
                ->concat($category->member_users->map(fn(User $user): array => [
                    'id' => 'singer-' . $user->id,
                    'label' => 'Singer: ' . $user->name,
                ]))
                ->concat($category->member_roles->map(fn(Role $role): array => [
                    'id' => 'role-' . $role->id,
                    'label' => 'Role: ' . $role->name,
                ]))
                ->concat($category->member_voice_parts->map(fn(VoicePart $voicePart): array => [
                    'id' => 'voice-part-' . $voicePart->id,
                    'label' => 'Voice part: ' . $voicePart->title,
                ]))
                ->values()
                ->all(),
            'ensembles' => $category->ensembles
                ->map(fn(Ensemble $ensemble): array => [
                    'id' => $ensemble->id,
                    'name' => $ensemble->name,
                ])
                ->values()
                ->all(),
            'members' => $this->forumCategoryAudience->membersForCategory($category)
                ->map(fn(Membership $membership): array => [
                    'id' => $membership->id,
                    'name' => $membership->user?->name ?? 'Former member',
                    'avatar_url' => $membership->user?->avatar_url,
                    'is_moderator' => collect($category->moderators->modelKeys())->contains($membership->user_id),
                    'roles' => $membership->roles
                        ->map(fn(Role $role): array => [
                            'id' => $role->id,
                            'name' => $role->name,
                        ])
                        ->values()
                        ->all(),
                    'voice_parts' => $membership->enrolments
                        ->map(fn(Enrolment $enrolment): VoicePart => $enrolment->voice_part)
                        ->unique('id')
                        ->map(fn(VoicePart $voicePart): array => [
                            'id' => $voicePart->id,
                            'title' => $voicePart->title,
                            'colour' => $voicePart->colour,
                        ])
                        ->values()
                        ->all(),
                ])
                ->values()
                ->all(),
        ];
    }

    /** @return array{view: string, filter: string, search: string, author: int|null, sort: string, sortDir: string} */

    private function filterTopicsBySearch(EloquentBuilder $query, string $search): EloquentBuilder
    {
        return $query->when($search !== '', fn(EloquentBuilder $query): EloquentBuilder => $query->where(
            fn(EloquentBuilder $searchQuery): EloquentBuilder => $searchQuery
                ->where('title', 'like', "%{$search}%")
                ->orWhere('body', 'like', "%{$search}%")
        ));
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

    /** @return array<string, mixed>|null */
    private function selectedTopicAuthor(?int $authorUserId): ?array
    {
        if ($authorUserId === null) {
            return null;
        }

        $membership = Membership::query()
            ->forEnsembles()
            ->with(['roles', 'user'])
            ->where('user_id', $authorUserId)
            ->first();
        $user = $membership?->user;

        if (!$user) {
            return null;
        }

        $roleString = $membership->roles->count() ? ' [' . $membership->roles->implode('name', ', ') . ']' : '';

        return [
            'value' => $user->id,
            'label' => $user->name . ' (' . $user->email . ')' . $roleString,
            'name' => $user->name,
            'avatarUrl' => $user->avatar_url,
            'email' => $user->email,
            'roles' => $membership->roles,
        ];
    }

}
