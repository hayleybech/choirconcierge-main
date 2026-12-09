<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class BulkUpdateEventRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update', Event::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'event_ids' => ['required', 'array'],
            'event_ids.*' => ['exists:events,id'],
            'event_type_id' => ['nullable', 'exists:event_types,id'],
            'ensemble_ids' => ['nullable', 'array'],
            'ensemble_ids.*' => ['exists:ensembles,id'],
        ];
    }
}
