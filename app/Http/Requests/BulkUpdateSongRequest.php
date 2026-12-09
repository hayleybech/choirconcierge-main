<?php

namespace App\Http\Requests;

use App\Models\Song;
use Illuminate\Foundation\Http\FormRequest;

class BulkUpdateSongRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update', Song::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'song_ids' => ['required', 'array'],
            'song_ids.*' => ['exists:songs,id'],
            'status_id' => ['nullable', 'exists:song_statuses,id'],
            'category_ids' => ['nullable', 'array'],
            'category_ids.*' => ['exists:song_categories,id'],
            'ensemble_ids' => ['nullable', 'array'],
            'ensemble_ids.*' => ['exists:ensembles,id'],
        ];
    }
}
