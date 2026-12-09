<?php

namespace App\Navigation;

use App\Features\ForumFeature;
use App\Features\InboxFeature;
use App\Models\Tenant;

class Navigation
{
    public function get(?string $tenant = null, bool $forApi = false): array
    {
        $tenantModel = $tenant ? Tenant::find($tenant) : null;
        $items = $tenantModel
            ? $this->tenantItems(
                InboxFeature::isEnabledFor($tenantModel, auth()->user()),
                ForumFeature::tenantEnabled($tenantModel),
            )
            : $this->centralItems();

        if ($forApi) {
            $return = $this->transformForApi($items, $tenant);
            return $return;
        }

        return $items;
    }

    protected function centralItems(): array
    {
        return [
            [
                'name' => 'Dashboard',
                'route' => 'central.dash',
                'icon' => 'fa-chart-line',
                'can' => 'view_dash',
                'showAsActiveForRoutes' => ['central.dash'],
                'items' => []
            ],
            [
                'name' => 'Tenants',
                'route' => 'central.tenants.index',
                'icon' => 'building',
                'can' => 'list_tenants',
                'showAsActiveForRoutes' => ['central.tenants.*'],
                'items' => []
            ],
            [
                'name' => 'Users',
                'route' => 'central.users.index',
                'icon' => 'users',
                'can' => 'list_tenants',
                'showAsActiveForRoutes' => ['central.users.*'],
                'items' => []
            ],
            [
                'name' => 'Communications',
                'route' => 'central.mail-logs.index',
                'icon' => 'fa-mail-bulk',
                'can' => 'list_tenants',
                'showAsActiveForRoutes' => ['central.mail-logs.*', 'central.announcements.*'],
                'items' => [
                    [
                        'name' => 'Mail Logs',
                        'route' => 'central.mail-logs.index',
                        'icon' => 'history',
                        'can' => 'list_tenants',
                        'showAsActiveForRoutes' => ['central.mail-logs.*'],
                    ],
                    [
                        'name' => 'Announcements',
                        'route' => 'central.announcements.create',
                        'icon' => 'bullhorn',
                        'can' => 'manage_product_announcements',
                        'showAsActiveForRoutes' => ['central.announcements.*'],
                    ],
                ],
            ],
        ];
    }

    protected function tenantItems(bool $inboxEnabled, bool $forumEnabled): array
    {
        return [
            [
                'name' => 'Dashboard',
                'route' => 'dash',
                'icon' => 'fa-chart-line',
                'can' => 'view_dash',
                'showAsActiveForRoutes' => ['dash'],
                'items' => []
            ],
            [
                'name' => 'Singers',
                'route' => 'singers.index',
                'icon' => 'fa-users',
                'can' => 'list_singers',
                'showAsActiveForRoutes' => ['singers.*', 'voice-parts.*', 'roles.*'],
                'items' => [
                    ['name' => 'Add New', 'route' => 'singers.create', 'icon' => 'fa-plus-square', 'can' => 'create_singer', 'showAsActiveForRoutes' => ['singers.create']],
                    ['name' => 'Voice Parts', 'route' => 'voice-parts.index', 'icon' => 'fa-users-class', 'can' => 'list_voice_parts', 'showAsActiveForRoutes' => ['voice-parts.*']],
                    ['name' => 'Roles', 'route' => 'roles.index', 'icon' => 'fa-user-tag', 'can' => 'list_roles', 'showAsActiveForRoutes' => ['roles.*']],
                ]
            ],
            [
                'name' => 'Songs',
                'route' => 'songs.index',
                'icon' => 'fa-list-music',
                'can' => 'list_songs',
                'showAsActiveForRoutes' => ['songs.*'],
                'items' => [
                    ['name' => 'Add New', 'route' => 'songs.create', 'icon' => 'fa-plus-square', 'can' => 'create_song', 'showAsActiveForRoutes' => ['singers.create']],
                    ['name' => 'Song Categories', 'route' => 'song-categories.index', 'icon' => 'tags', 'can' => 'list_songs', 'showAsActiveForRoutes' => ['song-categories.*']],
                ]
            ],
            [
                'name' => 'Events',
                'route' => 'events.index',
                'icon' => 'calendar',
                'can' => 'list_events',
                'showAsActiveForRoutes' => ['events.*'],
                'items' => [
                    ['name' => 'Add New', 'route' => 'events.create', 'icon' => 'fa-plus-square', 'can' => 'create_event', 'showAsActiveForRoutes' => ['events.create']],
                    ['name' => 'Event Types', 'route' => 'event-types.index', 'icon' => 'tags', 'can' => 'list_events', 'showAsActiveForRoutes' => ['event-types.*']],
                    ['name' => 'Calendar View', 'route' => 'events.calendar.month', 'icon' => 'calendar-alt', 'can' => 'list_events', 'showAsActiveForRoutes' => ['events.calendar.month']],
                    ['name' => 'Attendance Report', 'route' => 'events.reports.attendance', 'icon' => 'fa-analytics', 'can' => 'list_attendances', 'showAsActiveForRoutes' => ['events.reports.attendance']],
                ]
            ],
            [
                'name' => 'Documents',
                'route' => 'folders.index',
                'icon' => 'fa-folders',
                'can' => 'list_folders',
                'showAsActiveForRoutes' => ['folders.*'],
                'items' => [
                    ['name' => 'Add Folder', 'route' => 'folders.create', 'icon' => 'fa-plus-square', 'can' => 'create_folder', 'showAsActiveForRoutes' => ['folders.create']],
                ]
            ],
            [
                'name' => 'Riser Stacks',
                'route' => 'stacks.index',
                'icon' => 'fa-people-arrows',
                'can' => 'list_stacks',
                'showAsActiveForRoutes' => ['stacks.*'],
                'items' => [
                    ['name' => 'Add New', 'route' => 'stacks.create', 'icon' => 'fa-plus-square', 'can' => 'create_stack', 'showAsActiveForRoutes' => ['stacks.create']],
                ]
            ],
            [
                'name' => $inboxEnabled ? 'Inbox' : 'Communications',
                'route' => 'communications.index',
                'can' => 'view_mail_logs',
                'icon' => 'fa-mail-bulk',
                'showAsActiveForRoutes' => ['communications.*', 'groups.*'],
                'items' => [
                    ['name' => $inboxEnabled ? 'Compose' : 'Send Broadcast', 'route' => 'communications.create', 'icon' => 'inbox-out', 'can' => 'create_broadcast', 'showAsActiveForRoutes' => ['communications.create']],
                    [
                        'name' => 'Mailing Lists',
                        'route' => 'groups.index',
                        'icon' => 'fa-at',
                        'can' => 'list_groups',
                        'showAsActiveForRoutes' => ['groups.*'],
                    ]
                ]
            ],
            [
                'name' => 'Onboarding',
                'route' => 'tasks.index',
                'icon' => 'fa-tasks',
                'can' => 'list_tasks',
                'showAsActiveForRoutes' => ['tasks.*'],
                'items' => [
                    ['name' => 'Add New', 'route' => 'tasks.create', 'icon' => 'fa-plus-square', 'can' => 'create_task', 'showAsActiveForRoutes' => ['tasks.create']],
                ]
            ],
            [
                'name' => 'Polls',
                'route' => 'polls.index',
                'icon' => 'fa-poll',
                'can' => 'list_polls',
                'showAsActiveForRoutes' => ['polls.*'],
                'items' => [
                    ['name' => 'Add New', 'route' => 'polls.create', 'icon' => 'fa-plus-square', 'can' => 'create_poll', 'showAsActiveForRoutes' => ['polls.create']],
                ]
            ],
            ...($forumEnabled ? [[
                'name' => 'Discussions',
                'route' => 'forum.topics.index',
                'icon' => 'fa-comments',
                'can' => 'list_forum_categories',
                'showAsActiveForRoutes' => ['forum.*'],
                'items' => [
                    [
                        'name' => 'Channels',
                        'route' => 'forum.categories.index',
                        'icon' => 'fa-hashtag',
                        'can' => 'list_forum_categories',
                        'showAsActiveForRoutes' => ['forum.categories.*'],
                    ],
                ],
            ]] : []),
        ];
    }

    protected function transformForApi(array $items, ?string $tenant): array
    {
        return array_map(function ($item) use ($tenant) {
            if (isset($item['route'])) {
                $item['url'] = $this->generateUrl(
                    $item['route'],
                    $tenant ? ['tenant' => $tenant, ...$item['params'] ?? []] : $item['params'] ?? []
                );
                unset($item['params']);
            }

            if (isset($item['can'])) {
                $item['can'] = auth()->user()?->can($item['can']) ?? false;
            }

            if (isset($item['showAsActiveForRoutes'])) {
                $item['showAsActiveForUrls'] = $this->convertActiveRoutesToUrls(
                    $item['showAsActiveForRoutes'],
                    $tenant
                );
                unset($item['showAsActiveForRoutes']);
            }

            if (isset($item['items']) && !empty($item['items'])) {
                $item['items'] = $this->transformForApi($item['items'], $tenant);
            }

            return $item;
        }, $items);
    }

    /**
     * @param array<int, string> $routes
     * @return array<int, string>
     */
    protected function convertActiveRoutesToUrls(array $routes, ?string $tenant): array
    {
        return array_map(function (string $route) use ($tenant): string {
            $hasWildcard = str_ends_with($route, '.*');
            $route = $hasWildcard ? substr($route, 0, -2) : $route;

            if ($route === 'dash' && $tenant !== null) {
                return '/' . $tenant;
            }

            if ($route === 'central.dash') {
                return '/app';
            }

            $url = '/' . ($tenant ? $tenant . '/' : '') . str_replace('.', '/', $route);

            return $hasWildcard ? $url . '*' : $url;
        }, $routes);
    }

    protected function generateUrl(string $route, array $params = []): string
    {
        try {
            return route($route, $params, false);
        } catch (\Exception $e) {
            return $route;
        }
    }
}
