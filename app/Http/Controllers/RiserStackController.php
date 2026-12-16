<?php

namespace App\Http\Controllers;

use App\Http\Requests\RiserStackRequest;
use App\Models\Ensemble;
use App\Models\Membership;
use App\Models\RiserStack;
use App\Models\Role;
use App\Models\VoicePart;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class RiserStackController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(RiserStack::class, 'stack');
    }

    public function index(Request $request): Response
    {
        $user = auth()->user();
        $canUpdateRiserStacks = $user?->isSuperAdmin || $user?->membership?->hasAbility('riser_stacks_update');

        $userEnsemblesCount = $canUpdateRiserStacks ? Ensemble::count() : ($user?->membership?->enrolments->count() ?? 0);

        return Inertia::render('RiserStacks/Index', [
            'stacks' => $this->getStacks(),
            'ensembles' => Ensemble::forUser()->get(),
            'userEnsemblesCount' => $userEnsemblesCount,
        ]);
    }

    private function getStacks(): LengthAwarePaginator
    {
        return QueryBuilder::for(RiserStack::class)
            ->with('ensembles')
            ->allowedFilters([
                AllowedFilter::callback('search', static function (Builder $query, string $value): void {
                    $query->where('title', 'like', "%{$value}%");
                }),
                AllowedFilter::exact('ensembles.id'),
            ])
            ->allowedSorts(['title', 'created_at'])
            ->defaultSort('title')
            ->forEnsembles()
            ->paginate(20)
            ->appends(request()->query());
    }

    public function create(): Response
    {
        $singers = Membership::query()
            ->forEnsembles()
            ->active()
            ->with(['user', 'enrolments', 'roles'])
            ->get()
            ->append('user_avatar_thumb_url');

        return Inertia::render('RiserStacks/Create', [
            'voiceParts' => VoicePart::all()->values(),
            'singers' => $singers,
            'ensembles' => Ensemble::all()->values(),
            'roles' => Role::all()->values(),
        ]);
    }

    public function store(RiserStackRequest $request): RedirectResponse
    {
        $stack = RiserStack::create($request->validated());

        $positions = $this->prepPositions($request->validated('singer_positions'));
        $stack->members()->sync($positions);

        $stack->ensembles()->sync($request->validated('ensembles', []));

        return redirect()
            ->route('stacks.show', [$stack])
            ->with(['status' => 'Riser stack created. ']);
    }

    public function show(RiserStack $stack): Response
    {
        $stack->load(['members.user', 'ensembles']);
        $stack->members->each->append('user_avatar_thumb_url');

        $stack->can = [
            'update_stack' => auth()->user()?->can('update', $stack),
            'delete_stack' => auth()->user()?->can('delete', $stack),
        ];

        return Inertia::render('RiserStacks/Show', [
            'stack' => $stack,
        ]);
    }

    public function edit(RiserStack $stack): Response
    {
        // Get singers that are already on the riser stack.
        $stack->load(['members' => function ($query) {
            $query->active()->with('user');
        }, 'members.enrolments', 'ensembles']);
        $stack->members->each->append('user_avatar_thumb_url');

        // Get singers who are not already on the riser stack.
        $singers = Membership::query()
            ->forEnsembles()
            ->active()
            ->with(['user', 'enrolments', 'roles'])
            ->whereDoesntHave('riser_stacks', static function ($query) use ($stack) {
                $query->where('riser_stack_id', '=', $stack->id);
            })
            ->get()
            ->append('user_avatar_thumb_url');

        return Inertia::render('RiserStacks/Edit', [
            'stack' => $stack,
            'voiceParts' => VoicePart::all()->values(),
            'singers' => $singers->values(),
            'ensembles' => Ensemble::all()->values(),
            'roles' => Role::all()->values(),
        ]);
    }

    public function update(RiserStack $stack, RiserStackRequest $request): RedirectResponse
    {
        $stack->update($request->validated());

        $positions = $this->prepPositions($request->validated('singer_positions'));
        $stack->members()->sync($positions);

        $stack->ensembles()->sync($request->validated('ensembles', []));

        return redirect()
            ->route('stacks.show', [$stack])
            ->with(['status' => 'Riser stack updated. ']);
    }

    public function destroy(RiserStack $stack): RedirectResponse
    {
        $stack->delete();

        return redirect()
            ->route('stacks.index')
            ->with(['status' => 'Riser stack deleted. ']);
    }

    public function clone(RiserStack $stack): RedirectResponse
    {
        $this->authorize('create', RiserStack::class);

        $clone = $stack->load('members')
            ->replicate()
            ->fill([
                'title' => 'Copy of ' . $stack->title,
                'created_at' => now(),
                'update_at' => now(),
            ]);

        $clone->save();

        $clone->members()->attach($stack->members
            ->mapWithKeys(fn($member) => [$member->id => [
                'row' => $member->position->row,
                'column' => $member->position->column,
            ]])->all());

        return redirect()
            ->route('stacks.show', [$clone])
            ->with(['status' => 'Riser stack cloned. ']);
    }

    /**
     * Takes the crappy array format I sent the controller from React,
     * and turns it into a format compatible with sync().
     *
     * @todo Convert the riser position data within the React component.
     */
    public function bulkUpdate(Request $request): RedirectResponse
    {
        $this->authorize('viewAny', RiserStack::class);
        $this->authorize('create', RiserStack::class);

        $request->validate([
            'stack_ids' => 'required|array',
            'stack_ids.*' => 'exists:riser_stacks,id',
            'ensemble_ids' => 'required|array',
            'ensemble_ids.*' => 'exists:ensembles,id',
        ]);

        $stackIds = $request->input('stack_ids');
        $ensembleIds = $request->input('ensemble_ids');

        $stacks = RiserStack::whereIn('id', $stackIds)->get();

        foreach ($stacks as $stack) {
            $stack->ensembles()->sync($ensembleIds);
        }

        return redirect()
            ->route('stacks.index')
            ->with(['status' => count($stackIds) . ' riser stacks updated. ']);
    }

    public function bulkDestroy(Request $request): RedirectResponse
    {
        $this->authorize('delete', RiserStack::class);

        $request->validate([
            'stack_ids' => 'required|array',
            'stack_ids.*' => 'exists:riser_stacks,id',
        ]);

        $stackIds = $request->input('stack_ids');

        RiserStack::whereIn('id', $stackIds)->delete();

        return redirect()
            ->route('stacks.index')
            ->with(['status' => count($stackIds) . ' riser stacks deleted.']);
    }

    private function prepPositions(array $singerPositions): array
    {
        return collect($singerPositions)
            ->mapWithKeys(fn($item) => [
                $item['id'] => [
                    'row' => $item['position']['row'],
                    'column' => $item['position']['column'],
                ],
            ])
            ->all();
    }
}
