<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Song;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Response;

class FindForumTopicAttachableController extends Controller
{
    public function __invoke(?string $keyword = null): JsonResponse
    {
        $keyword = trim($keyword ?? '');

        if ($keyword === '') {
            return Response::json([]);
        }

        $searchTerm = '%'.$keyword.'%';
        $songs = $this->searchByTitle(
            Song::class,
            'song',
            ['categories', 'status', 'ensembles'],
            $searchTerm,
        );
        $events = $this->searchByTitle(
            Event::class,
            'event',
            ['type', 'ensembles'],
            $searchTerm,
        );

        return Response::json($songs
            ->concat($events)
            ->sortBy(fn(array $attachable): string => mb_strtolower($attachable['title']))
            ->take(10)
            ->values());
    }

    /**
     * @param class-string<Song|Event> $modelClass
     * @param 'song'|'event' $type
     * @param list<string> $relationsToSkip
     * @return Collection<int, array{id: int, type: 'song'|'event', title: string}>
     */
    private function searchByTitle(
        string $modelClass,
        string $type,
        array $relationsToSkip,
        string $searchTerm,
    ): Collection {
        return $modelClass::query()
            ->without($relationsToSkip)
            ->where('title', 'LIKE', $searchTerm)
            ->orderBy('title')
            ->limit(10)
            ->get()
            ->map(fn(Model $attachable): array => [
                'id' => (int) $attachable->getKey(),
                'type' => $type,
                'title' => (string) $attachable->getAttribute('title'),
            ]);
    }
}
