<?php

namespace App\Http\Controllers;

use App\Models\ForumTopic;
use App\Models\ForumTopicFollow;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class FollowedTopicController extends Controller
{
    public function store(Request $request, ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('view', $forumTopic);
        $this->authorize('view', $forumTopic->category);
        abort_if($forumTopic->trashed(), 404);

        $request->user()->membership->forumTopicFollows()->firstOrCreate([
            'forum_topic_id' => $forumTopic->id,
        ]);

        return back();
    }

    public function destroy(
        Request $request,
        ForumTopic $forumTopic,
        ForumTopicFollow $forumTopicFollow
    ): RedirectResponse {
        $this->authorize('view', $forumTopic);
        $this->authorize('view', $forumTopic->category);
        abort_if($forumTopic->trashed(), 404);

        $forumTopic->followers()
            ->whereKey($forumTopicFollow->getKey())
            ->where('membership_id', $request->user()->membership->id)
            ->firstOrFail()
            ->delete();

        return back();
    }
}
