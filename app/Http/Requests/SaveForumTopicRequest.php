<?php

namespace App\Http\Requests;

use App\Models\Event;
use App\Models\ForumCategory;
use App\Models\ForumTopic;
use App\Models\Song;
use App\Models\User;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveForumTopicRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $forumTopic = $this->route('forum_topic');

        if ($forumTopic instanceof ForumTopic) {
            return $this->user()?->can('update', $forumTopic) ?? false;
        }

        $forumCategory = $this->route('forum_category');

        return $forumCategory instanceof ForumCategory
            && ($this->user()?->can('create', [ForumTopic::class, $forumCategory]) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:20000'],
            'attachable_type' => ['nullable', 'required_with:attachable_id', 'string', Rule::in(['song', 'event'])],
            'attachable_id' => ['nullable', 'required_with:attachable_type', 'integer'],
        ];
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty() || ! $this->filled('attachable_type')) {
                return;
            }

            $user = $this->user();

            if (! $user instanceof User) {
                $validator->errors()->add('attachable_id', 'The selected song or event is invalid.');

                return;
            }

            $attachableExists = match ($this->input('attachable_type')) {
                'song' => Song::query()
                    ->forEnsembles($user)
                    ->whereKey($this->integer('attachable_id'))
                    ->exists(),
                'event' => Event::query()
                    ->forEnsembles($user)
                    ->whereKey($this->integer('attachable_id'))
                    ->exists(),
                default => false,
            };

            if (! $attachableExists) {
                $validator->errors()->add('attachable_id', 'The selected song or event is invalid.');
            }
        }];
    }

    public function attachable(): ?Model
    {
        $type = $this->validated('attachable_type');
        $id = $this->validated('attachable_id');
        $user = $this->user();

        if (! $type || ! $id || ! $user instanceof User) {
            return null;
        }

        return match ($type) {
            'song' => Song::query()->forEnsembles($user)->find($id),
            'event' => Event::query()->forEnsembles($user)->find($id),
            default => null,
        };
    }
}
