<?php

namespace App\Http\Controllers;

use App\CustomSorts\SongStatusSort;
use App\Enums\SingerStatus;
use App\Features\ForumFeature;
use App\Http\Requests\BulkDestroySongRequest;
use App\Http\Requests\BulkUpdateSongRequest;
use App\Http\Requests\SongRequest;
use App\Models\Ensemble;
use App\Models\Membership;
use App\Models\Role;
use App\Models\Song;
use App\Models\SongCategory;
use App\Models\SongStatus;
use App\Models\VoicePart;
use App\Notifications\SongPublished;
use App\Notifications\SongUpdated;
use App\Notifications\SongUploaded;
use App\Services\MemberTargetingPreview;
use App\Services\ForumTopicList;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class SongController extends Controller
{
    public function __construct(
        private ForumTopicList $forumTopicList,
        private MemberTargetingPreview $memberTargetingPreview,
    )
    {
        $this->authorizeResource(Song::class);
    }

    public function index(Request $request): InertiaResponse
    {
        $includePending = auth()->user()?->isSuperAdmin || auth()->user()?->membership->hasAbility('songs_update');
        $statuses = SongStatus::query()
            ->when(!$includePending, fn($query) => $query->where('title', '!=', 'Pending'))
            ->get();
        $defaultStatuses = $statuses->where('title', '!=', 'Archived')->pluck('id')->toArray();

        $includeNonAuditionSongs = auth()->user()?->isSuperAdmin || auth()->user()?->membership->status->status === SingerStatus::MEMBERS;

        $totalEnsemblesCount = Ensemble::count();
        $userEnsemblesCount = (auth()->user()?->isSuperAdmin || auth()->user()?->membership?->hasAbility('songs_update'))
            ? $totalEnsemblesCount
            : auth()->user()?->membership?->enrolments->count() ?? 0;

        return Inertia::render('Songs/Index', [
            'songs' => $this->getSongs($includePending, $defaultStatuses, $includeNonAuditionSongs),
            'statuses' => SongStatus::query()
                ->when(!$includePending, fn($query) => $query->where('title', '!=', 'Pending'))
                ->get()
                ->values(),
            'defaultStatuses' => $defaultStatuses,
            'categories' => SongCategory::all()->values(),
            'userEnsemblesCount' => $userEnsemblesCount,
            'ensembles' => Ensemble::query()
                ->forUser('songs_update')
                ->get(),
        ]);
    }

    public function create(): InertiaResponse
    {
        return Inertia::render('Songs/Create', [
            'categories' => SongCategory::all()->values(),
            'statuses' => SongStatus::all()->values(),
            'pitches' => Song::PITCHES,
            'ensembles' => Ensemble::all()->values(),
            'singerStatuses' => array_map(fn (SingerStatus $status): array => [
                'id' => $status->value,
                'name' => $status->label(),
                'slug' => $status->value,
            ], SingerStatus::cases()),
            'roles' => Role::query()->get()->values(),
            'voiceParts' => VoicePart::query()->get()->values(),
        ]);
    }

    public function store(SongRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $targetSelections = collect($validated)->only([
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
            'member_singer_statuses',
        ])->all();
        $song = Song::create(collect($validated)->except([
            'send_notification',
            'notification_message',
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
            'member_singer_statuses',
        ])->all());
        $song->syncMemberTargets($targetSelections);

        if (
            $song->status->title !== 'Pending'
            && (!$request->has('send_notification') || $request->boolean('send_notification'))
        ) {
            $notification = new SongUploaded($song);
            $recipients = $this->targetedRecipients($song);
            Notification::send($recipients, $notification);
            $notification->log($song->id, $recipients->first());
        }

        return redirect()
            ->route('songs.show', [$song])
            ->with(['status' => 'Song created. ']);
    }

    public function show(Song $song): InertiaResponse
    {
        $song->load(['member_users', 'member_roles', 'member_voice_parts', 'member_singer_statuses']);
        $user = auth()->user();
        $forumEnabled = ForumFeature::tenantEnabled(tenant());
        $topicCategories = $forumEnabled ? $this->forumTopicList->categoryOptions($user) : collect();
        $assessment_ready_count = $song->members()->active()->wherePivot('status', 'assessment-ready')->count();
        $performance_ready_count = $song->members()->active()->wherePivot('status', 'performance-ready')->count();

        $voice_parts_performance_ready_count = VoicePart::withCount([
            'enrolments as singers_count' => function (Builder $query) use ($song) {
                $query->whereHas('membership', function (Builder $query) {
                    $query->active();
                });
            },
            'enrolments as performance_ready_count' => function (Builder $query) use ($song) {
                $query
                    ->whereHas('membership', function (Builder $query) use ($song) {
                        $query
                            ->active()
                            ->whereHas('songs', function (Builder $query) use ($song) {
                                $query->where('songs.id', $song->id)
                                    ->where('membership_song.status', 'performance-ready');
                            });
                    })
                    ->with('songs');
            },
        ])->get();

        $song->can = [
            'update_song' => auth()->user()?->can('update', $song),
            'delete_song' => auth()->user()?->can('delete', $song),
        ];

        $song->append('my_learning');

        return Inertia::render('Songs/Show', [
            'song' => $song,
            'discussionTopics' => $forumEnabled ? $this->forumTopicList->attachedTo($song, $user) : collect(),
            'topicCategories' => $topicCategories,
            'mentionableSingersByCategory' => $topicCategories->isNotEmpty()
                ? $this->forumTopicList->mentionableSingersByCategory($user)
                : [],
            'attachment_types' => $song->attachments->mapToGroups(function ($attachment) {
                return [$attachment->type => $attachment];
            })->sortBy(function ($attachments, $type) {
                return match ($type) {
                    'sheet-music' => 0,
                    'full-mix-demo' => 1,
                    'learning-tracks' => 2,
                    'youtube' => 3,
                    'other' => 4,
                };
            }),
            'status_count' => [
                'performance_ready' => $performance_ready_count,
                'assessment_ready' => $assessment_ready_count,
                'learning' => Membership::active()->count() - $assessment_ready_count - $performance_ready_count,
            ],
            'voice_parts_count' => [
                'performance_ready' => $voice_parts_performance_ready_count,
            ],
        ]);
    }

    public function edit(Song $song): InertiaResponse
    {
        $song->load(['member_users', 'member_roles', 'member_voice_parts', 'member_singer_statuses']);

        return Inertia::render('Songs/Edit', [
            'categories' => SongCategory::all()->values(),
            'statuses' => SongStatus::all()->values(),
            'pitches' => Song::PITCHES,
            'song' => $song,
            'ensembles' => Ensemble::all()->values(),
            'singerStatuses' => array_map(fn (SingerStatus $status): array => [
                'id' => $status->value,
                'name' => $status->label(),
                'slug' => $status->value,
            ], SingerStatus::cases()),
            'roles' => Role::query()->get()->values(),
            'voiceParts' => VoicePart::query()->get()->values(),
        ]);
    }

    public function update(SongRequest $request, Song $song): RedirectResponse
    {
        $previousStatus = $song->status->title;
        $validated = $request->validated();
        $updatedStatus = SongStatus::findOrFail($validated['status']);
        $targetSelections = collect($validated)->only([
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
            'member_singer_statuses',
        ])->all();

        $song->update(collect($validated)->except([
            'send_notification',
            'notification_message',
            'member_singer_ids',
            'member_role_ids',
            'member_voice_part_ids',
            'member_singer_statuses',
        ])->all());
        $song->syncMemberTargets($targetSelections);

        $notification = null;

        if ($previousStatus === 'Pending' && in_array($updatedStatus->title, ['Learning', 'Active'], true)) {
            $notification = new SongPublished($song);
        } elseif (($validated['send_notification'] ?? false) && $updatedStatus->title !== 'Pending') {
            $notification = new SongUpdated($song, $validated['notification_message'] ?? null);
        }

        if ($notification !== null) {
            $recipients = $this->targetedRecipients($song);
            Notification::send($recipients, $notification);
            $notification->log($song->id, $recipients->first());
        }

        return redirect()
            ->route('songs.show', [$song])
            ->with(['status' => 'Song updated. ']);
    }

    public function destroy(Song $song): RedirectResponse
    {
        $song->delete();

        return redirect()
            ->route('songs.index')
            ->with(['status' => 'Song deleted. ']);
    }

    public function bulkUpdate(BulkUpdateSongRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $songIds = collect($validated['song_ids']);

        if (filled($validated['status_id'] ?? null)) {
            Song::whereIn('id', $songIds)->update(['status_id' => $validated['status_id']]);
        }

        if (array_key_exists('category_ids', $validated)) {
            $categoryIds = $validated['category_ids'] ?? [];
            $songIds->each(function (int|string $songId) use ($categoryIds): void {
                // We can use the song ID directly without fetching the model.
                (new Song(['id' => $songId]))->setRawAttributes(['id' => $songId], true)->categories()->sync($categoryIds);
            });
        }

        if (array_key_exists('ensemble_ids', $validated)) {
            $ensembleIds = $validated['ensemble_ids'] ?? [];
            $songIds->each(function (int|string $songId) use ($ensembleIds): void {
                (new Song(['id' => $songId]))->setRawAttributes(['id' => $songId], true)->ensembles()->sync($ensembleIds);
            });
        }

        return redirect()
            ->route('songs.index')
            ->with(['status' => $songIds->count() . ' songs updated. ']);
    }

    public function bulkDestroy(BulkDestroySongRequest $request): RedirectResponse
    {
        $songIds = collect($request->validated('song_ids'));

        Song::whereIn('id', $songIds)->delete();

        return redirect()
            ->route('songs.index')
            ->with(['status' => $songIds->count() . ' songs deleted. ']);
    }

    private function getSongs(bool $includePending, array $defaultStatuses, bool $includeNonAuditionSongs): LengthAwarePaginator
    {
        $user = auth()->user();
        $status = $user->membership?->status?->status;

        return QueryBuilder::for(Song::class)
            ->forEnsembles()
            ->visibleTo(auth()->user())
            ->when(! $includeNonAuditionSongs, fn (Builder $query) => $query->where(
                fn (Builder $audienceQuery) => $audienceQuery
                    ->where('show_for_prospects', true)
                    ->orWhereHas('member_users', fn (Builder $singerQuery) => $singerQuery->where('users.id', $user->getKey()))
                    ->when($status !== null, fn (Builder $audienceQuery) => $audienceQuery
                        ->orWhereHas('member_singer_statuses', fn (Builder $statusQuery) => $statusQuery
                            ->where('memberable_id', $status->value))),
            ))
            ->allowedFilters([
                'title',
                AllowedFilter::exact('status.id')
                    ->ignore($includePending ? [] : [SongStatus::where('title', '=', 'Pending')->value('id')])
                    ->default($defaultStatuses),
                AllowedFilter::exact('categories.id'),
                AllowedFilter::exact('ensembles.id'),
            ])
            ->defaultSort('title')
            ->allowedSorts([
                'title',
                'created_at',
                AllowedSort::custom('status-title', new SongStatusSort(), 'title'),
            ])
            ->paginate(50)->appends(request()->query());
    }

    /** @return Collection<int, \App\Models\User> */
    private function targetedRecipients(Song $song): Collection
    {
        return $this->memberTargetingPreview->eligibleMembers([
            'audience_type' => 'song_members',
            'singer_ids' => $song->member_users()->pluck('users.id')->all(),
            'role_ids' => $song->member_roles()->pluck('roles.id')->all(),
            'voice_part_ids' => $song->member_voice_parts()->pluck('voice_parts.id')->all(),
            'singer_statuses' => $song->member_singer_statuses()->pluck('memberable_id')->all(),
            'ensemble_ids' => $song->ensembles()->pluck('ensembles.id')->all(),
        ])
            ->get()
            ->pluck('user');
    }
}
