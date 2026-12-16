<?php

namespace App\Http\Requests;

use App\Enums\SingerStatus;
use App\Models\Event;
use App\Models\Folder;
use App\Models\Poll;
use App\Models\Song;
use App\Models\UserGroup;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MemberTargetingPreviewRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        return match ($this->input('audience_type')) {
            'folder_viewers', 'folder_editors' => $user->can('create', Folder::class)
                || $user->can('update', Folder::class),
            'poll_members' => $user->can('create', Poll::class)
                || $user->can('update', Poll::class),
            'event_members' => $user->can('create', Event::class)
                || $user->can('update', Event::class),
            'song_members' => $user->can('create', Song::class)
                || $user->can('update', Song::class),
            'mailing_list_recipients', 'mailing_list_senders' => $user->can('create', UserGroup::class)
                || $user->can('update', UserGroup::class),
            default => false,
        };
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'audience_type' => [
                'required',
                Rule::in([
                    'folder_viewers',
                    'folder_editors',
                    'poll_members',
                    'event_members',
                    'song_members',
                    'mailing_list_recipients',
                    'mailing_list_senders',
                ]),
            ],
            'singer_ids' => ['sometimes', 'array'],
            'singer_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('memberships', 'user_id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'role_ids' => ['sometimes', 'array'],
            'role_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('roles', 'id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'voice_part_ids' => ['sometimes', 'array'],
            'voice_part_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('voice_parts', 'id')
                    ->where('tenant_id', tenant('id'))
                    ->whereNull('deleted_at'),
            ],
            'singer_statuses' => ['sometimes', 'array'],
            'singer_statuses.*' => ['required', Rule::enum(SingerStatus::class)],
            'ensemble_ids' => ['sometimes', 'array'],
            'ensemble_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('ensembles', 'id')->where('tenant_id', tenant('id')),
            ],
        ];
    }
}
