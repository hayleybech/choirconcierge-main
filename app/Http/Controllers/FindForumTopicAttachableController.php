<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Song;
use Illuminate\Http\JsonResponse;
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
        $songs = Song::query()
            ->without(['categories', 'status', 'ensembles'])
            ->where('title', 'LIKE', $searchTerm)
            ->orderBy('title')
            ->limit(10)
            ->get()
            ->map(fn(Song $song): array => [
                'id' => $song->id,
                'type' => 'song',
                'title' => $song->title,
            ]);
        $events = Event::query()
            ->without(['type', 'ensembles'])
            ->where('title', 'LIKE', $searchTerm)
            ->orderBy('title')
            ->limit(10)
            ->get()
            ->map(fn(Event $event): array => [
                'id' => $event->id,
                'type' => 'event',
                'title' => $event->title,
            ]);

        return Response::json($songs
            ->concat($events)
            ->sortBy(fn(array $attachable): string => mb_strtolower($attachable['title']))
            ->take(10)
            ->values());
    }
}
