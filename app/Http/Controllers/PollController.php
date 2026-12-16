<?php

namespace App\Http\Controllers;

use App\Http\Requests\PollRequest;
use App\Models\Poll;
use App\Models\Ensemble;
use App\Models\Role;
use App\Models\VoicePart;
use App\Notifications\PollCreated;
use App\Services\MemberTargetingPreview;
use Illuminate\Support\Facades\DB;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Inertia\Inertia;
use Inertia\Response;

class PollController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(Poll::class);
    }

    public function index(): Response
    {
        $query = Poll::query()
            ->forEnsembles()
            ->visibleTo(auth()->user())
            ->with(['options', 'ensembles'])
            ->withCount(['votes' => function ($query) {
                $query->select(DB::raw('count(distinct membership_id)'));
            }]);

        /** @var LengthAwarePaginator $pagination */
        $pagination = QueryBuilder::for($query)
            ->allowedFilters([
                AllowedFilter::partial('title'),
                AllowedFilter::callback('status', function (Builder $query, $value) {
                    if ($value === 'open') {
                        $query->where('is_closed', false)
                            ->where(function (Builder $query) {
                                $query->whereNull('close_at')
                                    ->orWhere('close_at', '>', now());
                            });
                    } elseif ($value === 'closed') {
                        $query->where(function (Builder $query) {
                            $query->where('is_closed', true)
                                ->orWhere('close_at', '<=', now());
                        });
                    }
                }),
                AllowedFilter::exact('ensembles.id'),
            ])
            ->allowedSorts([
                'title',
                'created_at',
                'votes_count',
                'close_at',
            ])
            ->defaultSort('-created_at')
            ->paginate(15)
            ->appends(request()->query());

        return Inertia::render('Polls/Index', [
            'polls' => $pagination->getCollection(),
            'pagination' => $pagination,
            'ensembles' => Ensemble::forUser()->get()->values(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Polls/Create', [
            ...$this->targetingOptions(),
        ]);
    }

    public function store(PollRequest $request, MemberTargetingPreview $targetingPreview): RedirectResponse
    {
        $validated = $request->validated();
        $targetSelections = collect($validated)->only([
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
        ])->all();
        $poll = Poll::create($request->safe()->except([
            'options',
            'ensemble_ids',
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
        ]));

        $options = collect($request->input('options', []))
            ->map(fn ($label) => ['label' => $label]);
        $poll->options()->createMany($options->all());

        $poll->ensembles()->sync($request->input('ensemble_ids', []));
        $poll->syncMemberTargets($targetSelections);

        $notification = new PollCreated($poll);
        $recipients = $targetingPreview->eligibleMembers([
            'audience_type' => 'poll_members',
            'singer_ids' => $validated['member_singer_ids'] ?? [],
            'role_ids' => $validated['member_role_ids'] ?? [],
            'voice_part_ids' => $validated['member_voice_part_ids'] ?? [],
            'ensemble_ids' => $validated['ensemble_ids'] ?? [],
        ])->get()->pluck('user');
        Notification::send($recipients, $notification);
        $notification->log($poll->id, $recipients->first());

        return redirect()->route('polls.show', [$poll])->with(['status' => 'Poll created.']);
    }

    public function show(Poll $poll): Response
    {
        $poll->load([
            'options' => fn ($query) => $query->withCount('votes'),
            'ensembles',
            'member_users',
            'member_roles',
            'member_voice_parts',
        ]);
        $poll->addVotersToOptions();

        $membership = auth()->user()?->memberships()->firstWhere('tenant_id', '=', $poll->tenant_id);
        $myVoteOptionIds = [];
        if ($membership) {
            $myVoteOptionIds = $poll->votes()
                ->where('membership_id', $membership->id)
                ->pluck('poll_option_id')
                ->toArray();
        }

        return Inertia::render('Polls/Show', [
            'poll' => $poll,
            'my_vote_option_ids' => $myVoteOptionIds,
        ]);
    }

    public function edit(Poll $poll): Response
    {
        $poll->load(['options', 'ensembles', 'member_users', 'member_roles', 'member_voice_parts']);
        return Inertia::render('Polls/Edit', [
            'poll' => $poll,
            ...$this->targetingOptions(),
        ]);
    }

    public function update(Poll $poll, PollRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $poll->update(collect($validated)
            ->except([
                'options',
                'option_ids',
                'send_notification',
                'ensemble_ids',
                'is_anonymous',
                'member_singer_ids',
                'member_role_ids',
                'member_voice_part_ids',
            ])
            ->all());

        $existingOptions = $poll->options()->get()->keyBy('id');
        $submittedOptionIds = collect($validated['option_ids'] ?? []);
        $retainedOptionIds = collect($validated['options'])
            ->map(function (string $label, int $index) use ($poll, $existingOptions, $submittedOptionIds): int {
                $optionId = $submittedOptionIds->has($index)
                    ? $submittedOptionIds->get($index)
                    : $existingOptions->keys()->get($index);

                if ($optionId !== null) {
                    $option = $existingOptions->get($optionId);
                    $option->update(['label' => $label]);

                    return (int) $option->id;
                }

                return (int) $poll->options()->create(['label' => $label])->id;
            });

        $poll->options()->whereNotIn('id', $retainedOptionIds)->delete();
        $poll->ensembles()->sync($validated['ensemble_ids'] ?? []);
        if (collect(['member_singer_ids', 'member_role_ids', 'member_voice_part_ids'])
            ->contains(fn (string $key): bool => array_key_exists($key, $validated))) {
            $poll->syncMemberTargets(collect($validated)->only([
                'member_singer_ids',
                'member_role_ids',
                'member_voice_part_ids',
            ])->all());
        }

        return redirect()->route('polls.show', [$poll])->with(['status' => 'Poll updated.']);
    }

    public function bulkUpdate(Request $request): RedirectResponse
    {
        $this->authorize('viewAny', Poll::class);
        $this->authorize('update', Poll::class);

        $data = $request->validate([
            'poll_ids' => ['required', 'array'],
            'poll_ids.*' => ['exists:polls,id'],
            'is_closed' => ['nullable', 'sometimes', 'boolean'],
            'close_at' => ['nullable', 'sometimes', 'date_format:Y-m-d H:i:s'],
            'ensemble_ids' => ['nullable', 'sometimes', 'array'],
            'ensemble_ids.*' => ['exists:ensembles,id'],
        ]);

        $polls = Poll::whereIn('id', $data['poll_ids'])->get();

        foreach ($polls as $poll) {
            $updateData = [];
            if (! is_null($data['is_closed'] ?? null)) {
                $updateData['is_closed'] = $data['is_closed'];
            }
            if (! is_null($data['close_at'] ?? null)) {
                $updateData['close_at'] = $data['close_at'];
            }

            if (!empty($updateData)) {
                $poll->update($updateData);
            }

            if ($request->has('ensemble_ids')) {
                $poll->ensembles()->sync($data['ensemble_ids']);
            }
        }

        return redirect()
            ->route('polls.index')
            ->with(['status' => count($data['poll_ids']) . ' polls updated.']);
    }

    public function bulkDestroy(Request $request): RedirectResponse
    {
        $this->authorize('viewAny', Poll::class);
        $this->authorize('delete', Poll::class);

        $data = $request->validate([
            'poll_ids' => ['required', 'array'],
            'poll_ids.*' => ['exists:polls,id'],
        ]);

        Poll::whereIn('id', $data['poll_ids'])->delete();

        return redirect()
            ->route('polls.index')
            ->with(['status' => count($data['poll_ids']) . ' polls deleted.']);
    }

    public function destroy(Poll $poll): RedirectResponse
    {
        $poll->delete();
        return redirect()->route('polls.index')->with(['status' => 'Poll deleted.']);
    }

    public function vote(Request $request, Poll $poll): RedirectResponse
    {
        $this->authorize('view', $poll);

        if ($poll->is_closed) {
            return back()->with(['status' => 'Poll is closed.', 'success' => false]);
        }

        $membership = auth()->user()?->memberships()->firstWhere('tenant_id', '=', $poll->tenant_id);
        if (! $membership) {
            abort(403);
        }

        $optionIds = $request->input('option_ids');
        if (! is_array($optionIds)) {
            $optionId = $request->input('option_id');
            $optionIds = $optionId ? [$optionId] : [];
        }

        // Validate that options belong to this poll
        $validOptionIds = $poll->options()->whereIn('id', $optionIds)->pluck('id')->toArray();

        if (! $poll->can_vote_multiple && count($validOptionIds) > 1) {
            $validOptionIds = array_slice($validOptionIds, 0, 1);
        }

        // Replace votes with the new selection for idempotency
        $poll->votes()->where('membership_id', $membership->id)->delete();

        foreach ($validOptionIds as $id) {
            $poll->options()->where('id', $id)->first()?->votes()->create([
                'membership_id' => $membership->id,
            ]);
        }

        return back()->with(['status' => 'Your vote has been recorded.']);
    }

    public function close(Poll $poll): RedirectResponse
    {
        $poll->update(['is_closed' => true]);
        return back()->with(['status' => 'Poll closed.']);
    }

    public function open(Poll $poll): RedirectResponse
    {
        $poll->update([
            'is_closed' => false,
            'close_at' => null,
        ]);
        return back()->with(['status' => 'Poll re-opened.']);
    }

    /** @return array<string, mixed> */
    private function targetingOptions(): array
    {
        return [
            'ensembles' => Ensemble::all()->values(),
            'roles' => Role::where('name', '!=', 'User')->get()->values(),
            'voiceParts' => VoicePart::all()->values(),
        ];
    }
}
