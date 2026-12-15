<?php

namespace App\Http\Controllers;

use App\Http\Requests\MemberTargetingPreviewRequest;
use App\Models\Membership;
use App\Models\Role;
use App\Models\VoicePart;
use App\Services\MemberTargetingPreview;
use Illuminate\Http\JsonResponse;

class MemberTargetingPreviewController extends Controller
{
    public function __invoke(
        MemberTargetingPreviewRequest $request,
        MemberTargetingPreview $preview,
    ): JsonResponse
    {
        return response()->json($preview->eligibleMembers($request->validated())
            ->get()
            ->map(fn (Membership $membership): array => [
                'id' => $membership->user_id,
                'name' => $membership->user->name,
                'avatar_url' => $membership->user->avatar_url,
                'roles' => $membership->roles
                    ->map(fn (Role $role): array => [
                        'id' => $role->id,
                        'name' => $role->name,
                    ])
                    ->values(),
                'voice_parts' => $membership->enrolments
                    ->map(fn ($enrolment): VoicePart => $enrolment->voice_part)
                    ->unique('id')
                    ->map(fn (VoicePart $voicePart): array => [
                        'id' => $voicePart->id,
                        'title' => $voicePart->title,
                        'colour' => $voicePart->colour,
                    ])
                    ->values(),
            ])
            ->values());
    }
}
