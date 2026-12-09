<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreForumReplyRequest;
use App\Http\Requests\UpdateForumReplyRequest;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use Illuminate\Http\RedirectResponse;

class ForumReplyController extends Controller
{
    public function store(StoreForumReplyRequest $request, ForumTopic $forumTopic): RedirectResponse
    {
        $forumTopic->replies()->create([
            ...$request->validated(),
            'membership_id' => $request->user()->membership->id,
        ]);

        return back()->with(['status' => 'Reply posted.']);
    }

    public function update(UpdateForumReplyRequest $request, ForumReply $forumReply): RedirectResponse
    {
        $forumReply->update($request->validated());

        return back()->with(['status' => 'Reply saved.']);
    }

    public function destroy(ForumReply $forumReply): RedirectResponse
    {
        $this->authorize('delete', $forumReply);
        $forumReply->delete();

        return back()->with(['status' => 'Reply removed.']);
    }

    public function restore(int $forumReply): RedirectResponse
    {
        $reply = ForumReply::withTrashed()->findOrFail($forumReply);
        $this->authorize('restore', $reply);
        $reply->restore();

        return back()->with(['status' => 'Reply restored.']);
    }
}
