<?php

namespace App\Http\Requests;

use App\Models\ForumTopic;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ForumTopicIndexRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('viewAny', ForumTopic::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'view' => ['nullable', 'string', Rule::in(['latest', 'following', 'channels'])],
            'filter' => ['nullable', 'string', Rule::in(['all', 'unread'])],
            'search' => ['nullable', 'string', 'max:255'],
            'author' => ['nullable', 'integer', 'min:1'],
            'sort' => ['nullable', 'string', Rule::in(['created_at', 'activity'])],
            'sortDir' => ['nullable', 'string', Rule::in(['asc', 'desc'])],
        ];
    }

    /** @return array{view: string, filter: string, search: string, author: int|null, sort: string, sortDir: string} */
    public function topicOptions(): array
    {
        $options = $this->validated();

        return [
            'view' => $options['view'] ?? 'latest',
            'filter' => $options['filter'] ?? 'all',
            'search' => trim($options['search'] ?? ''),
            'author' => isset($options['author']) ? (int) $options['author'] : null,
            'sort' => $options['sort'] ?? 'created_at',
            'sortDir' => $options['sortDir'] ?? 'desc',
        ];
    }
}
