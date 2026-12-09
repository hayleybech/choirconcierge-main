<?php

namespace App\Http\Requests;

use App\Models\ForumReply;
use App\Models\ForumTopic;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreForumReplyRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $forumTopic = $this->route('forum_topic');

        return $forumTopic instanceof ForumTopic
            && ($this->user()?->can('create', [ForumReply::class, $forumTopic]) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $forumTopic = $this->route('forum_topic');
        $forumTopicId = $forumTopic instanceof ForumTopic ? $forumTopic->id : 0;

        return [
            'body' => ['required', 'string', 'max:20000'],
            'parent_id' => [
                'nullable',
                'integer',
                Rule::exists('forum_replies', 'id')->where(fn(QueryBuilder $query): QueryBuilder => $query
                    ->where('forum_topic_id', $forumTopicId)
                    ->whereNull('parent_id')
                    ->whereNull('deleted_at')),
            ],
        ];
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $forumTopic = $this->route('forum_topic');

            if ($validator->errors()->isEmpty() && $forumTopic instanceof ForumTopic && $forumTopic->is_locked) {
                $validator->errors()->add('topic', 'This topic is locked.');
            }
        }];
    }
}
