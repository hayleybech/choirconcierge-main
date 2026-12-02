<?php

namespace App\Http\Controllers;

use App\Models\Enrolment;
use App\Models\ForumCategory;
use App\Models\Membership;
use App\Models\Role;
use App\Models\VoicePart;
use App\Services\ForumCategoryAudience;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ForumCategoryAudiencePreviewController extends Controller
{
    public function __invoke(Request $request, ForumCategoryAudience $audience): JsonResponse
    {
        $this->authorize('create', ForumCategory::class);

        $selections = $request->validate($audience->validationRules());
        $selections['restrict_to_member_targets'] = ! empty($selections['member_singer_ids'])
            || ! empty($selections['member_role_ids'])
            || ! empty($selections['member_voice_part_ids']);
        $selections['restrict_to_ensembles'] = ! empty($selections['ensemble_ids']);

        return response()->json($audience->eligibleMembers($selections)
            ->get()
            ->map(fn(Membership $membership): array => [
                'id' => $membership->user_id,
                'name' => $membership->user->name,
                'avatar_url' => $membership->user->avatar_url,
                'roles' => $membership->roles
                    ->map(fn(Role $role): array => [
                        'id' => $role->id,
                        'name' => $role->name,
                    ])
                    ->values(),
                'voice_parts' => $membership->enrolments
                    ->map(fn(Enrolment $enrolment): VoicePart => $enrolment->voice_part)
                    ->unique('id')
                    ->map(fn(VoicePart $voicePart): array => [
                        'id' => $voicePart->id,
                        'title' => $voicePart->title,
                        'colour' => $voicePart->colour,
                    ])
                    ->values(),
            ])
            ->values());
    }
}
