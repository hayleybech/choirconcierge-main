<?php

namespace App\Http\Controllers;

use App\Http\Requests\DeleteForumCategoryRequest;
use App\Http\Requests\SaveForumCategoryRequest;
use App\Models\Ensemble;
use App\Models\ForumCategory;
use App\Models\Role;
use App\Models\VoicePart;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ForumCategoryController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(ForumCategory::class, 'forum_category');
    }

    public function index(): Response
    {
        $this->authorize('viewAny', ForumCategory::class);

        return Inertia::render('Forum/Channels/Index', [
            'categories' => ForumCategory::query()
                ->when(!(auth()->user()->can('create', ForumCategory::class)), fn(Builder $query) => $query->visibleTo(auth()->user()))
                ->with('ensembles:id,name')
                ->withCount('topics')
                ->orderBy('title')
                ->get()
                ->map(fn(ForumCategory $category): array => [
                    'id' => $category->id,
                    'title' => $category->title,
                    'colour' => $category->colour,
                    'is_choir_wide' => $category->is_choir_wide,
                    'ensembles' => $category->ensembles->map(fn(Ensemble $ensemble): array => [
                        'id' => $ensemble->id,
                        'name' => $ensemble->name,
                    ]),
                    'can_view_topics' => ForumCategory::query()->visibleTo(auth()->user())->pluck('id')->contains($category->id),
                    'topics_count' => $category->topics_count,
                ])
                ->values(),
            'ensembles' => auth()->user()->can('create', ForumCategory::class) ? Ensemble::query()->orderBy('name')->get(['id', 'name'])->values() : [],
            'canManageCategories' => auth()->user()->can('create', ForumCategory::class),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Forum/Channels/Create', [
            'ensembles' => Ensemble::query()->orderBy('name')->get(['id', 'name'])->values(),
            'roles' => Role::query()->where('name', '!=', 'User')->orderBy('name')->get(['id', 'name'])->values(),
            'voiceParts' => VoicePart::query()->orderBy('title')->get(['id', 'title', 'colour'])->values(),
        ]);
    }

    public function edit(ForumCategory $forum_category): Response
    {
        $forum_category->load([
            'ensembles:id,name',
            'member_users',
            'member_roles',
            'member_voice_parts',
            'moderators',
        ]);

        return Inertia::render('Forum/Channels/Edit', [
            'category' => [
                'id' => $forum_category->id,
                'title' => $forum_category->title,
                'description' => $forum_category->description,
                'colour' => $forum_category->colour,
                'is_choir_wide' => $forum_category->is_choir_wide,
                'ensembles' => $forum_category->ensembles->map(fn(Ensemble $ensemble): array => [
                    'id' => $ensemble->id,
                    'name' => $ensemble->name,
                ]),
                'member_users' => $forum_category->member_users,
                'member_roles' => $forum_category->member_roles,
                'member_voice_parts' => $forum_category->member_voice_parts,
                'moderators' => $forum_category->moderators,
            ],
            'ensembles' => Ensemble::query()->orderBy('name')->get(['id', 'name'])->values(),
            'roles' => Role::query()->where('name', '!=', 'User')->orderBy('name')->get(['id', 'name'])->values(),
            'voiceParts' => VoicePart::query()->orderBy('title')->get(['id', 'title', 'colour'])->values(),
        ]);
    }

    public function store(SaveForumCategoryRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $ensembleIds = collect($data['ensemble_ids'] ?? []);

        DB::transaction(function () use ($data, $ensembleIds): void {
            $category = ForumCategory::create([
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'colour' => $data['colour'] ?? ForumCategory::DEFAULT_COLOUR,
                'is_choir_wide' => $ensembleIds->isEmpty(),
            ]);
            $category->ensembles()->sync($ensembleIds->all());
            $this->syncAudience($category, $data);
        });

        return redirect()->route('forum.categories.index')->with(['status' => 'Forum category created.']);
    }

    public function update(SaveForumCategoryRequest $request, ForumCategory $forum_category): RedirectResponse
    {
        $data = $request->validated();
        $ensembleIds = collect($data['ensemble_ids'] ?? []);

        DB::transaction(function () use ($data, $ensembleIds, $forum_category): void {
            $forum_category->update([
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'colour' => $data['colour'] ?? $forum_category->colour,
                'is_choir_wide' => $ensembleIds->isEmpty(),
            ]);
            $forum_category->ensembles()->sync($ensembleIds->all());
            $this->syncAudience($forum_category, $data);
        });

        return redirect()->route('forum.categories.index')->with(['status' => 'Forum category saved.']);
    }

    public function destroy(DeleteForumCategoryRequest $request, ForumCategory $forum_category): RedirectResponse
    {
        $forum_category->delete();

        return back()->with(['status' => 'Forum category deleted.']);
    }


    /**
     * @param array<string, mixed> $data
     */
    private function syncAudience(ForumCategory $category, array $data): void
    {
        $category->syncAudience([
            'member_singer_ids' => $data['member_singer_ids'] ?? [],
            'member_role_ids' => $data['member_role_ids'] ?? [],
            'member_voice_part_ids' => $data['member_voice_part_ids'] ?? [],
            'moderator_ids' => $data['moderator_ids'] ?? [],
        ]);
    }

}
