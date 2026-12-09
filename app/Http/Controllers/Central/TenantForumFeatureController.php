<?php

namespace App\Http\Controllers\Central;

use App\Features\ForumFeature;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateTenantForumFeatureRequest;
use App\Models\Tenant;
use Illuminate\Http\RedirectResponse;

class TenantForumFeatureController extends Controller
{
    public function update(UpdateTenantForumFeatureRequest $request, Tenant $tenant): RedirectResponse
    {
        ForumFeature::setTenantEnabled($tenant, (bool) $request->validated('enabled'));

        return back()->with('status', 'Tenant Forum setting updated.');
    }
}