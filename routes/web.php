<?php

use App\Http\Controllers\Central;
use App\Http\Controllers\EmailPreferenceController;
use App\Http\Controllers\LocalVisualRegressionGalleryController;
use App\Http\Controllers\PitchChargePreferenceController;
use App\Http\Middleware\EnsureUserIsSuperAdmin;
use App\Http\Middleware\SampleByAuthentication;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

Route::redirect('/', config('app.public_site_url'));

Route::prefix('/app')->group(function () {
	Auth::routes();

    // Two-Factor Authentication Challenge
    Route::get('/two-factor-challenge', [App\Http\Controllers\Auth\TwoFactorChallengeController::class, 'create'])->name('auth.2fa.challenge');
    Route::post('/two-factor-challenge', [App\Http\Controllers\Auth\TwoFactorChallengeController::class, 'store']);

    Route::post('/login', [App\Http\Controllers\Auth\LoginController::class, 'login'])->name('login');

    Route::get('/email-preferences/unsubscribe/{user}/{category}', [EmailPreferenceController::class, 'unsubscribe'])
        ->name('email-preferences.unsubscribe')
        ->middleware('signed');

	// Switch organisation
	Route::get('/switch-choir/{newTenant}', [Central\SwitchTenantController::class, 'start'])->name('tenants.switch.start');

	Route::middleware(['auth'])->name('central.')->group(function () {
		Route::get('/', [Central\DashController::class, 'index'])->name('dash');
        Route::resource('default-dash', Central\DefaultDashController::class)->only(['index', 'update', 'destroy']);
        Route::resource('mail-logs', Central\MailLogController::class)->only(['index', 'show'])->middleware([EnsureUserIsSuperAdmin::class]);

        Route::middleware([EnsureUserIsSuperAdmin::class])->group(function () {
            Route::get('announcements/create', [Central\ProductAnnouncementController::class, 'create'])->name('announcements.create');
            Route::post('announcements', [Central\ProductAnnouncementController::class, 'store'])->name('announcements.store');
            Route::put('tenants/{tenant}/inbox-feature', [Central\TenantInboxFeatureController::class, 'update'])->name('tenants.inbox-feature.update');
            Route::put('tenants/{tenant}/forum-feature', [Central\TenantForumFeatureController::class, 'update'])->name('tenants.forum-feature.update');
        });

        // Tenants
        Route::resource('tenants', Central\TenantController::class)->only(['index', 'show', 'create', 'store']);
        Route::get('tenants/{tenant}/onboarding', Central\TenantOnboardingController::class)->name('tenants.onboarding');
        Route::get('tenants/{tenant}/track-demo', Central\TrackTenantSalesDemoController::class)->name('tenants.track-demo');
        Route::get('tenants/{tenant}/trial', [Central\TenantTrialController::class, 'update'])->name('tenants.trial.update');

        // Users
        Route::resource('users', Central\UserController::class)->only(['index', 'show']);

		// Account Settings
  Route::singleton('account', Central\AccountController::class)->only(['edit', 'update']);

        // Two-Factor Authentication
        Route::name('account.')->prefix('account')->group(function () {
            Route::put('/labs/pitch-charge', [PitchChargePreferenceController::class, 'update'])
                ->name('labs.pitch-charge.update');
            Route::put('/labs/inbox-preview', [App\Http\Controllers\InboxPreferenceController::class, 'update'])
                ->middleware(EnsureUserIsSuperAdmin::class)
                ->name('labs.inbox-preview.update');
            Route::put('/notifications', [EmailPreferenceController::class, 'update'])->name('notifications.update');
            Route::post('/two-factor/regenerate', [App\Http\Controllers\TwoFactorController::class, 'regenerate'])->name('two-factor.regenerate');
            Route::singleton('two-factor', App\Http\Controllers\TwoFactorController::class)->creatable()->only(['show', 'store', 'destroy']);
        });

        // Changelog
        Route::get('changelog', Central\ChangelogController::class)->name('changelog');
	});

    if (app()->environment(['local', 'testing'])) {
        Route::prefix('cgal')->name('local.visual-regression.')->group(function () {
            Route::get('/auth/two-factor-preview', [LocalVisualRegressionGalleryController::class, 'twoFactorPreview'])
                ->name('two-factor-preview');
            Route::get('/errors/{status}', [LocalVisualRegressionGalleryController::class, 'errorPreview'])
                ->where('status', '403|404|500')
                ->name('error-preview');

            Route::middleware('auth')->group(function () {
                Route::get('/', [LocalVisualRegressionGalleryController::class, 'index'])->name('index');
                Route::get('/two-factor-setup-preview', [LocalVisualRegressionGalleryController::class, 'twoFactorSetupPreview'])
                    ->name('two-factor-setup-preview');
                Route::get('/central-mail-logs-empty-preview', [LocalVisualRegressionGalleryController::class, 'centralMailLogsEmptyPreview'])
                    ->name('central-mail-logs-empty-preview');
                Route::get('/changelog-empty-preview', [LocalVisualRegressionGalleryController::class, 'changelogEmptyPreview'])
                    ->name('changelog-empty-preview');
                Route::get('/{case}/{viewport}/{variant}', [LocalVisualRegressionGalleryController::class, 'image'])
                    ->where([
                        'case' => '[a-z0-9-]+',
                        'viewport' => '[a-z0-9-]+',
                        'variant' => 'baseline|latest|diff',
                    ])
                    ->name('image');
            });
        });
    }
});

Route::fallback(fn () => abort(404))
    ->middleware(SampleByAuthentication::rate(1.0, 0.01));
