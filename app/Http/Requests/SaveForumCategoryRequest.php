<?php

namespace App\Http\Requests;

use App\Models\ForumCategory;
use App\Services\ForumCategoryAudience;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveForumCategoryRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $category = $this->route('forum_category');

        return $this->user()?->can($category ? 'update' : 'create', $category ?? ForumCategory::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(ForumCategoryAudience $audience): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'colour' => ['sometimes', 'required', Rule::in(ForumCategory::COLOURS)],
            ...$audience->validationRules(),
        ];
    }
}
