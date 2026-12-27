<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EventRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     *
     * @return bool
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<array>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'max:255'],
            'type_id' => ['required', 'exists:event_types,id'],
            'call_time' => ['required', 'date_format:Y-m-d H:i:s', 'before_or_equal:start_date'],
            'start_date' => ['required', 'date_format:Y-m-d H:i:s'],
            'end_date' => ['required', 'date_format:Y-m-d H:i:s', 'after:start_date'],
            'location_place_id' => ['nullable'],
            'location_icon' => ['nullable'],
            'location_name' => ['nullable'],
            'location_address' => ['nullable'],
            'description' => ['nullable', 'max:5000'],
            'ensembles' => ['nullable', 'array'],
            'ensembles.*' => ['integer', Rule::exists('ensembles', 'id')->where('tenant_id', tenant('id'))],
            'member_singer_ids' => ['sometimes', 'array'],
            'member_singer_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('memberships', 'user_id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'member_role_ids' => ['sometimes', 'array'],
            'member_role_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('roles', 'id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'member_voice_part_ids' => ['sometimes', 'array'],
            'member_voice_part_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('voice_parts', 'id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'member_singer_statuses' => ['prohibited'],

            'is_repeating' => ['boolean'],
            'repeat_frequency_unit' => ['exclude_unless:is_repeating,true', 'required'],
            'repeat_until' => [
                'exclude_unless:is_repeating,true',
                'required',
                'date_format:Y-m-d H:i:s',
                'after:start_date',
            ],
            'send_notification' => ['boolean'],
            'notification_message' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
