<?php

namespace App\Http\Controllers;

use App\Models\ForumTopic;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ForumTopicFollowController extends Controller
{
    public function index(Request $request): RedirectResponse
    {
        $options = $request->validate([
            'filter' => ['nullable', 'string', Rule::in(['all', 'unread'])],
            'sort' => ['nullable', 'string', Rule::in(['created_at', 'activity'])],
            'sortDir' => ['nullable', 'string', Rule::in(['asc', 'desc'])],
        ]);

        return redirect()->route('forum.topics.index', collect([
            'view' => 'following',
            'filter' => $options['filter'] ?? null,
            'sort' => $options['sort'] ?? null,
            'sortDir' => $options['sortDir'] ?? null,
        ])->filter(fn (mixed $value): bool => $value !== null)->all());
    }

    public function follow(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('view', $forumTopic);
        $this->authorize('view', $forumTopic->category);
        abort_if($forumTopic->trashed(), 404);

        request()->user()->membership->forumTopicFollows()->firstOrCreate([
            'forum_topic_id' => $forumTopic->id,
        ]);

        return back();
    }

    public function unfollow(ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('view', $forumTopic);
        $this->authorize('view', $forumTopic->category);
        abort_if($forumTopic->trashed(), 404);

        request()->user()->membership->forumTopicFollows()
            ->where('forum_topic_id', $forumTopic->id)
            ->delete();

        return back();
    }
}
