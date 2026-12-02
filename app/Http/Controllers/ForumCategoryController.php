<?php

namespace App\Http\Controllers;

use App\Models\Ensemble;
use App\Models\ForumCategory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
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
        $user = auth()->user();
        $this->authorize('viewAny', ForumCategory::class);

        $canManageCategories = $user->can('create', ForumCategory::class);
        $visibleCategoryIds = ForumCategory::query()->visibleTo($user)->pluck('id');
        $categories = ForumCategory::query()
            ->when(!$canManageCategories, fn(Builder $query) => $query->visibleTo($user))
            ->with('ensembles:id,name')
            ->withCount('topics')
            ->orderBy('title')
            ->get()
            ->map(fn(ForumCategory $category): array => [
                'id' => $category->id,
                'title' => $category->title,
                'is_choir_wide' => $category->is_choir_wide,
                'ensembles' => $category->ensembles->map(fn(Ensemble $ensemble): array => [
                    'id' => $ensemble->id,
                    'name' => $ensemble->name,
                ]),
                'can_view_topics' => $visibleCategoryIds->contains($category->id),
                'topics_count' => $category->topics_count,
            ])
            ->values();

        return Inertia::render('Forum/Channels/Index', [
            'categories' => $categories,
            'ensembles' => $canManageCategories ? Ensemble::query()->orderBy('name')->get(['id', 'name'])->values() : [],
            'canManageCategories' => $canManageCategories,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Forum/Channels/Create', [
            'ensembles' => Ensemble::query()->orderBy('name')->get(['id', 'name'])->values(),
        ]);
    }

    public function edit(ForumCategory $forum_category): Response
    {
        $forum_category->load('ensembles:id,name');

        return Inertia::render('Forum/Channels/Edit', [
            'category' => [
                'id' => $forum_category->id,
                'title' => $forum_category->title,
                'description' => $forum_category->description,
                'is_choir_wide' => $forum_category->is_choir_wide,
                'ensembles' => $forum_category->ensembles->map(fn(Ensemble $ensemble): array => [
                    'id' => $ensemble->id,
                    'name' => $ensemble->name,
                ]),
            ],
            'ensembles' => Ensemble::query()->orderBy('name')->get(['id', 'name'])->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate($this->rules());
        $ensembleIds = collect($data['ensemble_ids'] ?? []);
        $category = ForumCategory::create([
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'is_choir_wide' => $ensembleIds->isEmpty(),
        ]);
        $category->ensembles()->sync($ensembleIds->all());

        return redirect()->route('forum.categories.index')->with(['status' => 'Forum category created.']);
    }

    public function update(Request $request, ForumCategory $forum_category): RedirectResponse
    {
        $data = $request->validate($this->rules());
        $ensembleIds = collect($data['ensemble_ids'] ?? []);
        $forum_category->update([
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'is_choir_wide' => $ensembleIds->isEmpty(),
        ]);
        $forum_category->ensembles()->sync($ensembleIds->all());

        return redirect()->route('forum.categories.index')->with(['status' => 'Forum category saved.']);
    }

    public function destroy(Request $request, ForumCategory $forum_category): RedirectResponse
    {
        $request->validate([
            'confirmation' => ['required', 'in:DELETE'],
        ]);

        $forum_category->delete();

        return back()->with(['status' => 'Forum category deleted.']);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'ensemble_ids' => ['sometimes', 'array'],
            'ensemble_ids.*' => [
                'integer',
                Rule::exists('ensembles', 'id')->where('tenant_id', tenant('id')),
            ],
        ];
    }

}
