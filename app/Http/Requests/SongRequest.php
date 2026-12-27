<?php

namespace App\Http\Requests;

use App\Enums\SingerStatus;
use App\Models\Song;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SongRequest extends FormRequest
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
     * @param Song $song
     * @return array<array>
     */
    public function rules(Song $song): array
    {
        return [
            'title' => ['required', 'max:255'],
            'description' => ['nullable', 'max:5000'],
            'categories' => ['required', 'exists:song_categories,id'],
            'ensembles' => ['nullable', 'array'],
            'ensembles.*' => ['exists:ensembles,id'],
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
                Rule::exists('roles', 'id')->where('tenant_id', tenant('id'))->whereNull('deleted_at'),
            ],
            'member_voice_part_ids' => ['sometimes', 'array'],
            'member_voice_part_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('voice_parts', 'id')->where('tenant_id', tenant('id'))->whereNull('deleted_at'),
            ],
            'member_singer_statuses' => ['sometimes', 'array'],
            'member_singer_statuses.*' => [Rule::enum(SingerStatus::class)],
            'status' => ['required', 'exists:song_statuses,id'],
            'pitch_blown' => ['required'],
            'song' => [],
            'show_for_prospects' => ['boolean'],
            'send_notification' => ['boolean'],
            'notification_message' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
