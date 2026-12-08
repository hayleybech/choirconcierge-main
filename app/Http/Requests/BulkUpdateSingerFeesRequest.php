<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkUpdateSingerFeesRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update-fees') ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'singer_ids' => ['required', 'array', 'min:1'],
            'singer_ids.*' => ['required', 'integer', 'distinct', 'exists:memberships,id'],
            'freq' => ['required', Rule::in(['month', 'quarter', 'halfyear', 'year'])],
        ];
    }
}
