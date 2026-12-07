<?php

namespace App\Http\Controllers;

use App\CustomSorts\SongStatusSort;
use App\Enums\SingerStatus;
use App\Features\ForumFeature;
use App\Http\Requests\SongRequest;
use App\Models\Ensemble;
use App\Models\Membership;
use App\Models\Song;
use App\Models\SongCategory;
use App\Models\SongStatus;
use App\Models\VoicePart;
use App\Notifications\SongPublished;
use App\Notifications\SongUpdated;
use App\Notifications\SongUploaded;
use App\Services\ForumTopicList;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class SongController extends Controller
{
    public function __construct(private ForumTopicList $forumTopicList)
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
        $showForProspectsDefault = $includeNonAuditionSongs ? [false, true] : [true];

        $totalEnsemblesCount = Ensemble::count();
        $userEnsemblesCount = (auth()->user()?->isSuperAdmin || auth()->user()?->membership?->hasAbility('songs_update'))
            ? $totalEnsemblesCount
            : auth()->user()?->membership?->enrolments->count() ?? 0;

        return Inertia::render('Songs/Index', [
            'songs' => $this->getSongs($includePending, $defaultStatuses, $includeNonAuditionSongs, $showForProspectsDefault),
            'statuses' => SongStatus::query()
                ->when(!$includePending, fn($query) => $query->where('title', '!=', 'Pending'))
                ->get()
                ->values(),
            'defaultStatuses' => $defaultStatuses,
            'categories' => SongCategory::all()->values(),
            'showForProspectsDefault' => $showForProspectsDefault,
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
        ]);
    }

    public function store(SongRequest $request): RedirectResponse
    {
        $song = Song::create($request->safe()->except(['send_notification', 'notification_message']));

        if ($song->status->title !== 'Pending') {
            $notification = new SongUploaded($song);
            $recipients = Membership::active()->with('user')->get()->pluck('user');
            Notification::send($recipients, $notification);
            $notification->log($song->id, $recipients->first());
        }

        return redirect()
            ->route('songs.show', [$song])
            ->with(['status' => 'Song created. ']);
    }

    public function show(Song $song): InertiaResponse
    {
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
            'mentionableSingers' => $topicCategories->isNotEmpty()
                ? $this->forumTopicList->mentionableSingers($user)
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
        return Inertia::render('Songs/Edit', [
            'categories' => SongCategory::all()->values(),
            'statuses' => SongStatus::all()->values(),
            'pitches' => Song::PITCHES,
            'song' => $song,
            'ensembles' => Ensemble::all()->values(),
        ]);
    }

    public function update(SongRequest $request, Song $song): RedirectResponse
    {
        $previousStatus = $song->status->title;
        $updatedStatus = SongStatus::findOrFail($request->input('status'));

        $song->update($request->safe()->except(['send_notification', 'notification_message']));

        $notification = null;

        if ($previousStatus === 'Pending' && in_array($updatedStatus->title, ['Learning', 'Active'], true)) {
            $notification = new SongPublished($song);
        } elseif ($request->input('send_notification') && $updatedStatus->title !== 'Pending') {
            $notification = new SongUpdated($song, $request->input('notification_message'));
        }

        if ($notification !== null) {
            $recipients = Membership::active()->with('user')->get()->pluck('user');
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

    public function bulkUpdate(Request $request): RedirectResponse
    {
        $this->authorize('update', Song::class);

        $request->validate([
            'song_ids' => 'required|array',
            'song_ids.*' => 'exists:songs,id',
            'status_id' => 'nullable|exists:song_statuses,id',
            'category_ids' => 'nullable|array',
            'category_ids.*' => 'exists:song_categories,id',
            'ensemble_ids' => 'nullable|array',
            'ensemble_ids.*' => 'exists:ensembles,id',
        ]);

        $songIds = $request->input('song_ids');

        if ($request->filled('status_id')) {
            Song::whereIn('id', $songIds)->update(['status_id' => $request->status_id]);
        }

        if ($request->has('category_ids')) {
            $categoryIds = $request->input('category_ids');
            foreach ($songIds as $songId) {
                // We can use the song ID directly without fetching the model.
                (new Song(['id' => $songId]))->setRawAttributes(['id' => $songId], true)->categories()->sync($categoryIds);
            }
        }

        if ($request->has('ensemble_ids')) {
            $ensembleIds = $request->input('ensemble_ids');
            foreach ($songIds as $songId) {
                (new Song(['id' => $songId]))->setRawAttributes(['id' => $songId], true)->ensembles()->sync($ensembleIds);
            }
        }

        return redirect()
            ->route('songs.index')
            ->with(['status' => count($songIds) . ' songs updated. ']);
    }

    public function bulkDestroy(Request $request): RedirectResponse
    {
        $this->authorize('delete', Song::class);

        $request->validate([
            'song_ids' => 'required|array',
            'song_ids.*' => 'exists:songs,id',
        ]);

        $songIds = $request->input('song_ids');

        Song::whereIn('id', $songIds)->delete();

        return redirect()
            ->route('songs.index')
            ->with(['status' => count($songIds) . ' songs deleted. ']);
    }

    private function getSongs(bool $includePending, array $defaultStatuses, bool $includeNonAuditionSongs, array $showForProspectsDefault): LengthAwarePaginator
    {
        return QueryBuilder::for(Song::class)
            ->forEnsembles()
            ->allowedFilters([
                'title',
                AllowedFilter::exact('status.id')
                    ->ignore($includePending ? [] : [SongStatus::where('title', '=', 'Pending')->value('id')])
                    ->default($defaultStatuses),
                AllowedFilter::callback('show_for_prospects', function (Builder $query, $value) use ($includeNonAuditionSongs): void {
                    $selectedValues = collect((array)$value)
                        ->reject(fn($selectedValue) => is_null($selectedValue) || $selectedValue === '')
                        ->values();

                    $query->when(
                        $includeNonAuditionSongs,
                        fn (Builder $query) => $query->whereIn('show_for_prospects', $selectedValues->isEmpty() ? [false, true] : $selectedValues->all()),
                        fn (Builder $query) => $query->where('show_for_prospects', true),
                    );
                })
                    ->default($showForProspectsDefault),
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
}
