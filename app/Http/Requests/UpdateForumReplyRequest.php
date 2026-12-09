<?php

namespace App\Http\Requests;

use App\Models\ForumReply;
use Illuminate\Foundation\Http\FormRequest;

class UpdateForumReplyRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $forumReply = $this->route('forum_reply');

        return $forumReply instanceof ForumReply
            && ($this->user()?->can('update', $forumReply) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'body' => ['required', 'string', 'max:20000'],
        ];
    }
}
