<?php

declare(strict_types=1);

use App\Http\Controllers\AccountController;
use App\Http\Controllers\TwoFactorController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\AttendanceReportController;
use App\Http\Controllers\CompleteSingerTaskController;
use App\Http\Controllers\CustomFieldController;
use App\Http\Controllers\CustomFieldEntryController;
use App\Http\Controllers\CustomiseUpcomingEventsWidgetController;
use App\Http\Controllers\DashController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\EmailPreferenceController;
use App\Http\Controllers\EnrolmentController;
use App\Http\Controllers\EnsembleController;
use App\Http\Controllers\EventActivityController;
use App\Http\Controllers\EventCalendarController;
use App\Http\Controllers\EventCheckInController;
use App\Http\Controllers\EventCheckInKioskController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\EventTypeController;
use App\Http\Controllers\ForumCategoryController;
use App\Http\Controllers\ForumTopicController;
use App\Http\Controllers\ForumReactionController;
use App\Http\Controllers\ForumTopicFollowController;
use App\Http\Controllers\ExportMemberController;
use App\Http\Controllers\FindSongController;
use App\Http\Controllers\FolderController;
use App\Http\Controllers\ICalController;
use App\Http\Controllers\ImpersonateUserController;
use App\Http\Controllers\ImportSingerController;
use App\Http\Controllers\ImportSingerTemplateController;
use App\Http\Controllers\LearningStatusController;
use App\Http\Controllers\MailboxController;
use App\Http\Controllers\MailLogController;
use App\Http\Controllers\MailLogOpenController;
use App\Http\Controllers\MoveActivityController;
use App\Http\Controllers\RecurringEventController;
use App\Http\Controllers\RiserStackController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\RsvpController;
use App\Http\Controllers\RsvpFromNotificationController;
use App\Http\Controllers\Search\FindSingerController;
use App\Http\Controllers\Search\GlobalFindUserController;
use App\Http\Controllers\BroadcastController;
use App\Http\Controllers\SingerAttendanceController;
use App\Http\Controllers\SingerController;
use App\Http\Controllers\SongCategoryController;
use App\Http\Controllers\TenantAssetsController;
use App\Http\Controllers\TenantController;
use App\Http\Controllers\UpdateSingerFeeController;
use App\Http\Controllers\SingerPlacementController;
use App\Http\Controllers\SongAttachmentController;
use App\Http\Controllers\SongController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TaskNotificationTemplateController;
use App\Http\Controllers\UpdateMyLearningStatusController;
use App\Http\Controllers\UpdateSingerStatusController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\UserGroupController;
use App\Http\Controllers\VoicePartController;
use App\Http\Controllers\PollController;
use App\Http\Middleware\BlockMemberAccessWhenNoActiveSubscription;
use App\Http\Middleware\EnsureUserIsMember;
use App\Http\Middleware\EnsureUserIsSuperAdmin;
use App\Http\Middleware\NoRobots;
use App\Http\Middleware\RedirectTenantFromDomainToFolder;
use App\Http\Middleware\SetTenantRouteParam;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Stancl\Tenancy\Middleware\InitializeTenancyByDomainOrSubdomain;
use Stancl\Tenancy\Middleware\InitializeTenancyByPath;

/*
|--------------------------------------------------------------------------
| Tenant Routes
|--------------------------------------------------------------------------
|
| Here you can register the tenant routes for your application.
| These routes are loaded by the TenantRouteServiceProvider.
|
| Feel free to customize them however you want. Good luck!
|
*/



// Redirect subdomains to folders
// test.choirconcierge.com/singers => choirconcierge.com/test/singers
Route::middleware([
	InitializeTenancyByDomainOrSubdomain::class,
	RedirectTenantFromDomainToFolder::class
])->domain('{tenant}.'.config('tenancy.central_domains')[0])->group(function () {
	Route::any('/{any}', function ($any) {
		// any other url, subfolders also
	})->where('any', '.*');
});

Route::middleware([
    'web',
	InitializeTenancyByPath::class,
    SetTenantRouteParam::class,
    NoRobots::class,
])->prefix('/{tenant}')->group(function () {

    // Public calendar feed
    Route::get('/events-ical', [ICalController::class, 'index'])
        ->name('events.feed');

    Route::middleware([
        BlockMemberAccessWhenNoActiveSubscription::class,

    ])->group(function() {
        // Tenant asset - path version as path tenancy isn't supported by the library
        Route::get('/tenancy/assets/{path?}', [TenantAssetsController::class, 'asset'])
            ->where('path', '(.*)')
            ->name('tenancy.asset');


        /** Mailbox **/
        Route::get('/mailbox/process', [MailboxController::class, 'process']);

        // Mail log open tracking
        Route::get('/mail-log/open/{mail_log_uid}/{email}', [MailLogOpenController::class, 'show'])
            ->name('mail-logs.open');

        // Event Email magic links (no login required)
        Route::get('/events/{event}/email-rsvp/{user}', RsvpFromNotificationController::class)
            ->name('events.rsvp-from-email')
            ->middleware('signed');

        Route::middleware([
            'auth',
            EnsureUserIsMember::class
        ])->group(function() {

            // Dashboard
            Route::get('/', [DashController::class, 'index'])->name('dash');
            Route::put('/widgets/upcoming/events', CustomiseUpcomingEventsWidgetController::class)->name('widgets.upcoming-events');
            Route::get('buttons', fn () => Inertia::render('Buttons/Index'))->name('buttons.index');

            // Account Settings
            Route::singleton('account', AccountController::class)->only(['edit', 'update']);
            Route::name('account.')->prefix('account')->group(function () {
                Route::put('/inbox-preference', [App\Http\Controllers\InboxPreferenceController::class, 'update'])
                    ->middleware(EnsureUserIsSuperAdmin::class)
                    ->name('inbox-preference.update');
                Route::put('/notifications', [EmailPreferenceController::class, 'update'])->name('notifications.update');
                Route::post('/two-factor/regenerate', [TwoFactorController::class, 'regenerate'])->name('two-factor.regenerate');
                Route::singleton('two-factor', TwoFactorController::class)->creatable()->only(['show', 'store', 'destroy']);
            });

            // Singers module
            Route::get('singers/export', ExportMemberController::class)->name('singers.export');
            Route::get('singers/{singer}/attendance', [SingerAttendanceController::class, '__invoke'])->name('singers.attendance');
            Route::post('singers/bulk-update', [SingerController::class, 'bulkUpdate'])->name('singers.bulk-update');
            Route::post('singers/bulk-fees', [SingerController::class, 'bulkUpdateFees'])->name('singers.bulk-fees.update');
            Route::post('singers/bulk-destroy', [SingerController::class, 'bulkDestroy'])->name('singers.bulk-destroy');
            Route::resource('singers', SingerController::class);
            Route::resource('singers.placements', SingerPlacementController::class)->only(['create', 'store', 'edit', 'update']);
            Route::resource('singers.enrolments', EnrolmentController::class)->only(['store', 'update', 'destroy']);
            Route::put('singers/{singer}/fees', UpdateSingerFeeController::class)->name('singers.fees.update');
            Route::post('singers/import', ImportSingerController::class)->name('singers.import');
            Route::post('singers/import/preview', [ImportSingerController::class, 'preview'])->name('singers.import.preview');
            Route::get('singers/import/template', ImportSingerTemplateController::class)->name('singers.import.template');
            Route::get('singers/{singer}/status/update', UpdateSingerStatusController::class)->name('singers.statuses.update');
            Route::get('singers/{singer}/tasks/{task}/complete', CompleteSingerTaskController::class)->name('task.complete');
            Route::resource('singers.custom-fields', CustomFieldEntryController::class)
                ->parameters(['custom-fields' => 'entry'])
                ->only(['store', 'update']);

            // Custom Fields
            Route::resource('custom-fields', CustomFieldController::class)->only(['store', 'destroy']);

            // Songs module
            Route::post('songs/bulk-update', [SongController::class, 'bulkUpdate'])->name('songs.bulk-update');
            Route::post('songs/bulk-destroy', [SongController::class, 'bulkDestroy'])->name('songs.bulk-destroy');
            Route::resource('songs', SongController::class);
            Route::resource('songs.attachments', SongAttachmentController::class)->only(['store', 'show', 'update', 'destroy'])->middleware('employee');
            Route::post('songs/{song}/my-learning', UpdateMyLearningStatusController::class)->name('songs.my-learning.update');
            Route::resource('songs.singers', LearningStatusController::class)->only(['index', 'update']);
            Route::post('songs/{song}/singers/bulk-update', [LearningStatusController::class, 'bulkUpdate'])->name('songs.singers.bulk-update');

            // Song Categories module
            Route::resource('song-categories', SongCategoryController::class)->only(['index', 'store', 'update', 'destroy']);

            // Events module
            Route::post('events/bulk-update', [EventController::class, 'bulkUpdate'])->name('events.bulk-update');
            Route::post('events/bulk-destroy', [EventController::class, 'bulkDestroy'])->name('events.bulk-destroy');
            Route::resource('events', EventController::class);
            Route::get('events/{event}/clone', [EventController::class, 'clone'])->name('events.clone');
            Route::resource('events.rsvps', RsvpController::class)->only(['index', 'store', 'update', 'destroy']);
            Route::put('events/{event}/rsvps/{singer}/status', [RsvpController::class, 'updateSinger'])->name('events.rsvps.updateSinger');
            Route::post('events/{event}/rsvps/bulk', [RsvpController::class, 'bulkUpdate'])->name('events.rsvps.bulkUpdate');
            Route::resource('events.attendances', AttendanceController::class)->only(['index']);
            Route::resource('events.activities', EventActivityController::class)->only(['store', 'update', 'destroy']);
            Route::post('events/{event}/activities/{activity}/move', MoveActivityController::class)->name('events.activities.move');
            Route::get('events/calendar/month', EventCalendarController::class)->name('events.calendar.month');
            Route::controller(RecurringEventController::class)
                ->prefix('events/{event}/recurring/')
                ->name('events.recurring.')
                ->group(function () {
                    Route::get('edit/{mode}', 'edit')->name('edit');
                    Route::put('{mode}', 'update')->name('update');
                    Route::get('delete/{mode}', 'destroy')->name('delete');
                });

            Route::resource('events.check-ins', EventCheckInController::class)->only(['index', 'store'])->middleware('signed');
            Route::resource('events.kiosk-check-ins', EventCheckInKioskController::class)->only(['index', 'store']);

            Route::put('events/{event}/attendances/{singer}', [AttendanceController::class, 'update'])->name('events.attendances.update');
            Route::post('events/{event}/attendances/bulk', [AttendanceController::class, 'bulkUpdate'])->name('events.attendances.bulkUpdate');
            Route::post('events/{event}/attendances', [AttendanceController::class, 'updateAll'])->name('events.attendances.updateAll');
            Route::get('events/reports/attendance', AttendanceReportController::class)->name('events.reports.attendance');

            // Event Categories module
            Route::resource('event-types', EventTypeController::class)->only(['index', 'store', 'update', 'destroy']);

            // Documents module
            Route::resource('folders', FolderController::class)->except(['show']);
            Route::resource('folders.documents', DocumentController::class)->only(['store', 'show', 'update', 'destroy']);

            // Risers module
            Route::post('stacks/bulk-update', [RiserStackController::class, 'bulkUpdate'])->name('stacks.bulk-update');
            Route::post('stacks/bulk-destroy', [RiserStackController::class, 'bulkDestroy'])->name('stacks.bulk-destroy');
            Route::resource('stacks', RiserStackController::class);
            Route::get('stacks/{stack}/clone', [RiserStackController::class, 'clone'])->name('stacks.clone');

            // Users/Team module
            Route::prefix('users')->group(static function () {

                Route::controller(UserController::class)->group(function () {
                    // Index
                    Route::get('/', 'index')->name('users.index');

                    // AJAX Search
                    Route::get('/find', 'findUsers')->name('findUsers');
                    Route::get('/roles/find', 'findRoles')->name('findRoles');
                    Route::get('/voice-parts/find', 'findVoiceParts')->name('findVoiceParts');
                    Route::get('/singer-status/find', 'findSingerStatuses')->name('findSingerStatuses');

                    // Attach/Detach role from a user
                    Route::get('{user}/roles/{role}/detach', 'detachRole')->name('users.detachrole');
                    Route::post('{user}/role', 'addRoles')->name('users.addroles');
                });


                // User Impersonation
                Route::get('{user}/impersonate', [ImpersonateUserController::class, 'start'])->name('users.impersonate');
                Route::get('/impersonation/stop', [ImpersonateUserController::class, 'stop'])->name('impersonation.stop');
            });

            // Search APIs
            Route::prefix('find')->name('find.')->group(function () {
                Route::get('/singers', FindSingerController::class)->name('singers');
                Route::get('/songs/{keyword}', FindSongController::class)->name('songs');
            });

            // Global Search APIs
            Route::prefix('find')->group(function () {
                Route::get('/users', GlobalFindUserController::class)->name('global-find.users');
            });

            // Mailing Lists (User Groups) module
            Route::prefix('groups')->name('groups.')->group(function () {
                Route::post('bulk-destroy', [UserGroupController::class, 'bulkDestroy'])->name('bulk-destroy');
            });
            Route::get('/communications/create', [BroadcastController::class, 'create'])->name('communications.create');
            Route::post('/communications', [BroadcastController::class, 'store'])->name('communications.store');
            Route::resource('inbox', MailLogController::class)
                ->only(['index', 'show'])
                ->names([
                    'index' => 'communications.index',
                    'show' => 'communications.show',
                ])
                ->middleware(EnsureUserIsMember::class)
                ->parameters([
                    'inbox' => 'mail_log',
                ]);
            Route::resource('groups', UserGroupController::class);

            // Tasks module
            Route::resource('tasks', TaskController::class)->only(['index', 'create', 'store', 'show', 'destroy']);
            Route::resource('tasks.notifications', TaskNotificationTemplateController::class)->except('index');

            // Voice Parts module
            Route::resource('voice-parts', VoicePartController::class)->except(['show']);

            // Roles module
            Route::resource('roles', RoleController::class);
            Route::get('roles/{role}/clone', [RoleController::class, 'clone'])->name('roles.clone');

            // Polls module
            Route::post('polls/bulk-update', [PollController::class, 'bulkUpdate'])->name('polls.bulk-update');
            Route::post('polls/bulk-destroy', [PollController::class, 'bulkDestroy'])->name('polls.bulk-destroy');
            Route::resource('polls', PollController::class);
            Route::post('polls/{poll}/vote', [PollController::class, 'vote'])->name('polls.vote');
            Route::put('polls/{poll}/close', [PollController::class, 'close'])->name('polls.close');
            Route::put('polls/{poll}/open', [PollController::class, 'open'])->name('polls.open');

            // Discussions module
            Route::prefix('forum')->name('forum.')->group(function () {
                Route::get('/', [ForumTopicController::class, 'index'])->name('topics.index');
                Route::get('following', [ForumTopicFollowController::class, 'index'])->name('following.index');
                Route::put('topics/{forum_topic}/follow', [ForumTopicFollowController::class, 'follow'])->name('topics.follow');
                Route::delete('topics/{forum_topic}/follow', [ForumTopicFollowController::class, 'unfollow'])->name('topics.unfollow');

                Route::get('channels', [ForumCategoryController::class, 'channels'])->name('channels.index');

                Route::resource('categories', ForumCategoryController::class)
                    ->parameters(['categories' => 'forum_category'])
                    ->only(['index', 'create', 'store', 'edit', 'update', 'destroy']);

                Route::get('topics/create', [ForumTopicController::class, 'create'])->name('topics.create');
                Route::get('topics/{forum_topic}/edit', [ForumTopicController::class, 'edit'])->name('topics.edit');
                Route::get('categories/{forum_category}/topics/create', [ForumTopicController::class, 'create'])
                    ->name('categories.topics.create');
                Route::get('categories/{forum_category}/topics', [ForumTopicController::class, 'categoryIndex'])
                    ->name('categories.topics.index');
                Route::post('categories/{forum_category}/topics', [ForumTopicController::class, 'store'])
                    ->name('categories.topics.store');
                Route::get('topics/{forum_topic}', [ForumTopicController::class, 'show'])
                    ->name('topics.show');
                Route::put('topics/{forum_topic}', [ForumTopicController::class, 'update'])
                    ->name('topics.update');
                Route::delete('topics/{forum_topic}', [ForumTopicController::class, 'destroy'])
                    ->name('topics.destroy');
                Route::post('topics/{forum_topic}/restore', [ForumTopicController::class, 'restore'])
                    ->name('topics.restore');
                Route::put('topics/{forum_topic}/lock', [ForumTopicController::class, 'lock'])
                    ->name('topics.lock');
                Route::put('topics/{forum_topic}/pin', [ForumTopicController::class, 'pin'])
                    ->name('topics.pin');
                Route::post('topics/{forum_topic}/replies', [ForumTopicController::class, 'storeReply'])
                    ->name('topics.replies.store');
                Route::put('replies/{forum_reply}', [ForumTopicController::class, 'updateReply'])
                    ->name('replies.update');
                Route::delete('replies/{forum_reply}', [ForumTopicController::class, 'destroyReply'])
                    ->name('replies.destroy');
                Route::post('topics/{forum_topic}/reactions', [ForumReactionController::class, 'storeTopic'])
                    ->name('topics.reactions.store');
                Route::delete('topics/{forum_topic}/reactions', [ForumReactionController::class, 'destroyTopic'])
                    ->name('topics.reactions.destroy');
                Route::post('replies/{forum_reply}/reactions', [ForumReactionController::class, 'storeReply'])
                    ->name('replies.reactions.store');
                Route::delete('replies/{forum_reply}/reactions', [ForumReactionController::class, 'destroyReply'])
                    ->name('replies.reactions.destroy');
                Route::post('replies/{forum_reply}/restore', [ForumTopicController::class, 'restoreReply'])
                    ->name('replies.restore');
            });

            // Organisation Settings
            Route::get('/organisation', [TenantController::class, 'edit'])->name('organisation.edit');
            Route::post('/organisation', [TenantController::class, 'update'])->name('organisation.update');

            // Sub-groups aka Ensembles aka Choirs
            Route::resource('organisations.ensembles', EnsembleController::class)->only(['store', 'update', 'destroy']);
        });
    });
});
