<?php

namespace App\Http\Middleware;

use App\Features\ForumFeature;
use Closure;
use Illuminate\Http\Request;
use Stancl\Tenancy\Contracts\Tenant as TenantContract;

class EnsureForumFeatureEnabled
{
    public function handle(Request $request, Closure $next): mixed
    {
        $tenant = tenancy()->tenant;

        abort_unless($tenant instanceof TenantContract && ForumFeature::tenantEnabled($tenant), 404);

        return $next($request);
    }
}