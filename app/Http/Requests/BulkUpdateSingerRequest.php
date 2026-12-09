<?php

namespace App\Http\Requests;

use App\Enums\SingerStatus;
use App\Models\Membership;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkUpdateSingerRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update', Membership::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'singer_ids' => ['required', 'array'],
            'singer_ids.*' => ['exists:memberships,id'],
            'status' => ['required', Rule::enum(SingerStatus::class)],
        ];
    }
}
