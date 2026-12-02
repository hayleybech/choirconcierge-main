<?php

namespace App\Http\Controllers;

use App\Models\ForumReaction;
use App\Models\ForumReply;
use App\Models\ForumTopic;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ForumReactionController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'target_type' => ['required', 'string', Rule::in(['topic', 'reply'])],
            'target_id' => ['required', 'integer', 'min:1'],
            'emoji' => ['required', 'string', Rule::in(ForumReaction::SUPPORTED_EMOJIS)],
        ]);

        $target = $this->resolveTarget($data['target_type'], (int) $data['target_id']);
        $this->authorizeTarget($target);

        $target->reactions()->firstOrCreate([
            'membership_id' => $request->user()->membership->id,
            'emoji' => $data['emoji'],
        ]);

        return back();
    }

    public function destroy(Request $request, ForumReaction $reaction): RedirectResponse
    {
        abort_unless($reaction->membership_id === $request->user()->membership->id, 404);

        $target = $reaction->reactionable;
        abort_unless($target instanceof ForumTopic || $target instanceof ForumReply, 404);
        $this->authorizeTarget($target);

        $reaction->delete();

        return back();
    }

    private function resolveTarget(string $targetType, int $targetId): ForumTopic|ForumReply
    {
        return match ($targetType) {
            'topic' => ForumTopic::query()->findOrFail($targetId),
            'reply' => ForumReply::query()->findOrFail($targetId),
        };
    }

    private function authorizeTarget(ForumTopic|ForumReply $target): void
    {
        abort_if($target->trashed(), 404);

        $this->authorize('view', $target);
        $category = $target instanceof ForumTopic ? $target->category : $target->topic->category;
        $this->authorize('view', $category);
    }
}
