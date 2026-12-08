<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Song;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Response;

class FindForumTopicAttachableController extends Controller
{
    public function __invoke(Request $request, ?string $keyword = null): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);

        $keyword = trim($keyword ?? '');

        if ($keyword === '') {
            return Response::json([]);
        }

        $searchTerm = '%'.$keyword.'%';
        $songs = $this->searchByTitle(
            Song::class,
            'song',
            ['categories', 'status', 'ensembles'],
            ['categories:id,title', 'status:id,title'],
            $searchTerm,
            $user,
        );
        $events = $this->searchByTitle(
            Event::class,
            'event',
            ['type', 'ensembles'],
            ['type:id,title'],
            $searchTerm,
            $user,
        );

        return Response::json($songs
            ->concat($events->all())
            ->sortBy(fn(array $attachable): string => mb_strtolower($attachable['title']))
            ->take(10)
            ->values());
    }

    /**
     * @param class-string<Song|Event> $modelClass
     * @param 'song'|'event' $type
     * @param list<string> $relationsToSkip
     * @param list<string> $relationsToLoad
     * @param string $searchTerm
     * @return Collection<int, array{id: int, type: 'song'|'event', title: string, status?: string|null, categories?: list<string>, start_date?: string|null, event_type?: string|null}>
     */
    private function searchByTitle(
        string $modelClass,
        string $type,
        array $relationsToSkip,
        array $relationsToLoad,
        string $searchTerm,
        User $user,
    ): Collection {
        return $modelClass::query()
            ->forEnsembles($user)
            ->without($relationsToSkip)
            ->with($relationsToLoad)
            ->where('title', 'LIKE', $searchTerm)
            ->orderBy('title')
            ->limit(10)
            ->get()
            ->map(function (Model $attachable) use ($type): array {
                $details = match (true) {
                    $attachable instanceof Song => [
                        'status' => $attachable->status?->title,
                        'categories' => $attachable->categories->pluck('title')->values()->all(),
                    ],
                    $attachable instanceof Event => [
                        'start_date' => $attachable->start_date?->toIso8601String(),
                        'event_type' => $attachable->type?->title,
                    ],
                    default => [],
                };

                return [
                    'id' => (int) $attachable->getKey(),
                    'type' => $type,
                    'title' => (string) $attachable->getAttribute('title'),
                    ...$details,
                ];
            });
    }
}
