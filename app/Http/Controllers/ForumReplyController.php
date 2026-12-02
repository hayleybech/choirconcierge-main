<?php

namespace App\Http\Controllers;

use App\Models\ForumReply;
use App\Models\ForumTopic;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ForumReplyController extends Controller
{
    public function store(Request $request, ForumTopic $forumTopic): RedirectResponse
    {
        $this->authorize('create', [ForumReply::class, $forumTopic]);

        if ($forumTopic->is_locked) {
            throw ValidationException::withMessages(['topic' => 'This topic is locked.']);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'max:20000'],
            'parent_id' => [
                'nullable',
                'integer',
                Rule::exists('forum_replies', 'id')->where(fn(QueryBuilder $query) => $query
                    ->where('forum_topic_id', $forumTopic->id)
                    ->whereNull('parent_id')
                    ->whereNull('deleted_at')),
            ],
        ]);

        $forumTopic->replies()->create([
            ...$data,
            'membership_id' => $request->user()->membership->id,
        ]);

        return back()->with(['status' => 'Reply posted.']);
    }

    public function update(Request $request, ForumReply $forumReply): RedirectResponse
    {
        $this->authorize('update', $forumReply);
        $forumReply->update($request->validate([
            'body' => ['required', 'string', 'max:20000'],
        ]));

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
