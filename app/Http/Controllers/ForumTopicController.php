<?php

namespace App\Http\Controllers;

use App\Models\Enrolment;
use App\Models\Ensemble;
use App\Models\Event;
use App\Models\ForumCategory;
use App\Models\ForumReaction;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use App\Models\Membership;
use App\Models\Role;
use App\Models\Song;
use App\Models\User;
use App\Models\VoicePart;
use App\Services\ForumCategoryAudience;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Eloquent\Model;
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
    public function index(Request $request, ?ForumCategory $forumCategory = null): Response
    {
        if ($forumCategory) {
            return $this->categoryTopicsIndex($request, $forumCategory);
        }

        $this->authorize('viewAny', ForumTopic::class);

        $user = request()->user();
        $membershipId = $user->membership->id;
        $options = $this->validatedTopicOptions($request);
        $categories = $this->visibleCategories($user);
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
            ? $user->membership->followedForumTopics()->getQuery()->select('forum_topics.*')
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
                'attachable',
                'latestReply.authorMembership.user',
                'reads' => fn(HasMany $query) => $query->where('membership_id', $membershipId),
                'reactions.membership.user',
            ]), $options['sort'], $options['sortDir'], $options['view'] === 'channels')
            ->get()
            ->map(fn(ForumTopic $topic): array => $this->topicListItem($topic, $membershipId))
            ->when($options['filter'] === 'unread', fn(Collection $topics): Collection => $topics->where('is_unread', true)->values());

        $latestPinnedTopic = in_array($options['view'], ['latest', 'channels'], true)
            ? ForumTopic::query()
                ->whereIn('forum_category_id', $categories->pluck('id'))
                ->where('is_pinned', true)
                ->with([
                    'authorMembership.user',
                    'category',
                    'attachable',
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
            'latestPinnedTopic' => $latestPinnedTopic ? $this->topicListItem($latestPinnedTopic, $membershipId) : null,
            'view' => $options['view'],
            'sort' => $options['sort'],
            'sortDir' => $options['sortDir'],
            'groupByCategory' => $options['view'] === 'channels',
        ]);
    }

    private function categoryTopicsIndex(Request $request, ForumCategory $forumCategory): Response
    {
        $this->authorize('view', $forumCategory);

        $user = request()->user();
        $membershipId = $user->membership->id;
        $options = $this->validatedTopicOptions($request);
        $categories = $this->visibleCategories($user);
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
                'attachable',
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
                    'colour' => $category->colour,
                    'description' => $category->description,
                    'topics_count' => $category->topics_count,
                ])
                ->values(),
            'topics' => $topics,
            'canCreateTopic' => $user->can('create', [ForumTopic::class, $forumCategory]),
            'canManageCategories' => $user->can('create', ForumCategory::class),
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

        $topicCategories = $this->visibleCategories($request->user())
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'colour' => $category->colour,
                'topics_count' => $category->topics_count,
            ])
            ->values();

        abort_if($topicCategories->isEmpty(), 403);

        return Inertia::render('Forum/Topics/Create', [
            'category' => [
                'id' => $forumCategory->id,
                'title' => $forumCategory->title,
                'colour' => $forumCategory->colour,
            ],
            'topicCategories' => $topicCategories,
            'mentionableSingers' => $this->mentionableSingers($request->user()),
        ]);
    }

    public function createGlobal(Request $request): Response
    {
        $this->authorize('viewAny', ForumTopic::class);

        $topicCategories = $this->visibleCategories($request->user())
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'colour' => $category->colour,
                'topics_count' => $category->topics_count,
            ])
            ->values();

        abort_if($topicCategories->isEmpty(), 403);

        return Inertia::render('Forum/Topics/Create', [
            'category' => null,
            'topicCategories' => $topicCategories,
            'mentionableSingers' => $this->mentionableSingers($request->user()),
        ]);
    }

    public function store(Request $request, ForumCategory $forumCategory): RedirectResponse
    {
        $this->authorize('create', [ForumTopic::class, $forumCategory]);

        $data = $this->validatedTopicData($request);

        $topic = $forumCategory->topics()->create([
            ...$data['attributes'],
            'membership_id' => $request->user()->membership->id,
        ]);
        $topic->attachable()->associate($data['attachable']);
        $topic->save();

        return redirect()->route('forum.topics.show', ['forum_topic' => $topic]);
    }

    public function show(int $forumTopic): Response
    {
        $topic = ForumTopic::withTrashed()
            ->with(['category', 'attachable', 'authorMembership.user', 'latestReply', 'reactions.membership.user'])
            ->findOrFail($forumTopic);
        $this->authorize('view', $topic);

        $user = request()->user();
        $followId = $user->membership->forumTopicFollows()
            ->where('forum_topic_id', $topic->id)
            ->value('id');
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
                $canRemoveReply = $user->can('delete', $reply);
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
                    'can_remove' => $canRemoveReply,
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
                'attachable' => $this->topicAttachableData($topic->attachable),
                'author_name' => $topic->authorMembership?->user?->name ?? 'Former member',
                'author_membership_id' => $topic->authorMembership?->user ? $topic->authorMembership->id : null,
                'author_avatar_url' => $topic->authorMembership?->user?->avatar_url,
                'created_at' => $topic->created_at->toIso8601String(),
                'is_locked' => $topic->is_locked,
                'is_pinned' => $topic->is_pinned,
                'is_deleted' => $topic->trashed(),
                'can_edit' => $canEditTopic,
                'is_following' => $followId !== null,
                'follow_id' => $followId,
                'reactions' => $this->reactionsFor($topic, $user->membership->id),
            ],
            'replies' => $replies,
            'canModerate' => $canModerate,
            'mentionableSingers' => $this->mentionableSingers($user),
            'canReply' => !$topic->is_locked && !$topic->trashed()
                && $user->can('create', [ForumReply::class, $topic]),
        ]);
    }

    public function edit(Request $request, ForumTopic $forumTopic): Response
    {
        $this->authorize('update', $forumTopic);
        $forumTopic->load(['category', 'attachable']);

        return Inertia::render('Forum/Topics/Edit', [
            'category' => [
                'id' => $forumTopic->category->id,
                'title' => $forumTopic->category->title,
            ],
            'topic' => [
                'id' => $forumTopic->id,
                'title' => $forumTopic->title,
                'body' => $forumTopic->body,
                'attachable' => $this->topicAttachableData($forumTopic->attachable),
            ],
            'mentionableSingers' => $this->mentionableSingers($request->user()),
        ]);
    }

    public function update(Request $request, ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('update', $forumTopic);

        $data = $this->validatedTopicData($request);
        $forumTopic->fill($data['attributes']);
        $forumTopic->attachable()->associate($data['attachable']);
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
     * @return array{attributes: array{title: string, body: string}, attachable: Model|null}
     */
    private function validatedTopicData(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:20000'],
            'attachable_type' => ['nullable', 'required_with:attachable_id', 'string', Rule::in(['song', 'event'])],
            'attachable_id' => ['nullable', 'required_with:attachable_type', 'integer'],
        ]);

        $attachable = match ($data['attachable_type'] ?? null) {
            'song' => Song::query()->find($data['attachable_id']),
            'event' => Event::query()->find($data['attachable_id']),
            default => null,
        };

        if (($data['attachable_type'] ?? null) !== null && $attachable === null) {
            throw ValidationException::withMessages([
                'attachable_id' => 'The selected song or event is invalid.',
            ]);
        }

        return [
            'attributes' => [
                'title' => $data['title'],
                'body' => $data['body'],
            ],
            'attachable' => $attachable,
        ];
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
        $moderatorUserIds = collect($category->moderators->modelKeys());
        $availableFilters = collect()
            ->when(! $category->is_choir_wide, fn(Collection $filters): Collection => $filters->concat(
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
            ->all();
        $members = app(ForumCategoryAudience::class)->membersForCategory($category)
            ->map(fn(Membership $membership): array => [
                'id' => $membership->id,
                'name' => $membership->user?->name ?? 'Former member',
                'avatar_url' => $membership->user?->avatar_url,
                'is_moderator' => $moderatorUserIds->contains($membership->user_id),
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
            ->all();

        return [
            'id' => $category->id,
            'title' => $category->title,
            'colour' => $category->colour,
            'description' => $category->description,
            'is_choir_wide' => $category->is_choir_wide,
            'available_to_all' => $category->is_choir_wide && ! $hasMemberTargets,
            'available_filters' => $availableFilters,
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

    /** @return array{view: string, filter: string, search: string, author: int|null, sort: string, sortDir: string} */
    private function validatedTopicOptions(Request $request): array
    {
        $options = $request->validate([
            'view' => ['nullable', 'string', Rule::in(['latest', 'following', 'channels'])],
            'filter' => ['nullable', 'string', Rule::in(['all', 'unread'])],
            'search' => ['nullable', 'string', 'max:255'],
            'author' => ['nullable', 'integer', 'min:1'],
            'sort' => ['nullable', 'string', Rule::in(['created_at', 'activity'])],
            'sortDir' => ['nullable', 'string', Rule::in(['asc', 'desc'])],
        ]);

        return [
            'view' => $options['view'] ?? 'latest',
            'filter' => $options['filter'] ?? 'all',
            'search' => trim($options['search'] ?? ''),
            'author' => isset($options['author']) ? (int)$options['author'] : null,
            'sort' => $options['sort'] ?? 'created_at',
            'sortDir' => $options['sortDir'] ?? 'desc',
        ];
    }

    private function filterTopicsBySearch(EloquentBuilder $query, string $search): EloquentBuilder
    {
        return $query->when($search !== '', fn(EloquentBuilder $query): EloquentBuilder => $query->where(
            fn(EloquentBuilder $searchQuery): EloquentBuilder => $searchQuery
                ->where('title', 'like', "%{$search}%")
                ->orWhere('body', 'like', "%{$search}%")
        ));
    }

    /** @return array<int, array{id: int, name: string, avatar_url: string|null}> */
    private function mentionableSingers(User $user): array
    {
        return Membership::query()
            ->active()
            ->where('user_id', '!=', $user->id)
            ->with('user')
            ->get()
            ->sortBy(fn(Membership $membership): string => $membership->user?->name ?? '')
            ->map(fn(Membership $membership): ?array => $membership->user ? [
                'id' => $membership->id,
                'name' => $membership->user->name,
                'avatar_url' => $membership->user->avatar_url,
            ] : null)
            ->filter()
            ->values()
            ->all();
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

    /** @return array<string, mixed> */
    private function topicListItem(ForumTopic $topic, int $membershipId): array
    {
        $author = $topic->authorMembership?->user;
        $latestReplyAuthor = $topic->latestReply?->authorMembership?->user;
        $read = $topic->reads->first();

        return [
            'id' => $topic->id,
            'title' => $topic->title,
            'attachable' => $this->topicAttachableData($topic->attachable),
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

    /** @return array{id: int, type: 'song'|'event', title: string}|null */
    private function topicAttachableData(?Model $attachable): ?array
    {
        if ($attachable instanceof Song) {
            return [
                'id' => $attachable->id,
                'type' => 'song',
                'title' => $attachable->title,
            ];
        }

        if ($attachable instanceof Event) {
            return [
                'id' => $attachable->id,
                'type' => 'event',
                'title' => $attachable->title,
            ];
        }

        return null;
    }

    /** @return array<int, array{emoji: string, count: int, reacted: bool, reaction_id: int|null, reactors: array<int, array{id: int, name: string, avatar_url: string}>}> */
    private function reactionsFor(ForumTopic|ForumReply $target, int $membershipId): array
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
