---
sessionId: session-261222-192151-1v4k
---

# Requirements

### Overview & Goals

Make event attendance reports use a stable, event-specific invitation set instead of recalculating invitations from current membership and targeting data. Extend the existing `MarkAbsencesAfterEvents` job because it already runs after an event and is the current place where unknown attendance becomes absent, while making invitation locking independent from absence marking.

The result should:

- Include singers who joined after the event was created but were active and eligible when the event started.
- Keep singers who were recorded for an old event even if current targeting no longer matches them.
- Prevent later role, voice-part, status, or targeting changes from changing the locked invitation denominator, while keeping attendance responses editable.
- Preserve manually recorded, QR, and kiosk attendance responses.
- Be safe if the hourly job runs more than once or overlaps.

### Scope

**In scope**

- Use the existing `attendances` row for each event/membership as the invitation record; an `unknown` response means invited but not yet classified as present or absent.
- Add one event-level `invitations_locked_at` marker so the application can distinguish a locked invitation set from a still-editable invitation set; do not add an attendance-finalization marker.
- Update `MarkAbsencesAfterEvents` to insert missing eligible `unknown` rows, then convert remaining `unknown` rows to `absent` only when there is a reliable attendance signal. These automatic response updates must not prevent later manual corrections.
- Use event-start membership status and event ensemble/target rules for the invitation calculation.
- Correct legacy-event reporting so it relies on recorded attendance and does not apply today’s targeting to historical records.
- Update attendance screens and reports to use the locked invitation set after `invitations_locked_at` is set.
- Add a tenant-aware, rerunnable `app/Console/Commands/BackfillHistoricalInvitations.php` command so the post-history status-based invitations are converted into attendance rows.
- Add regression coverage for late joiners, historical targeting changes, retries, legacy-era normalization, tenant processing, and targeting edits across the event lifecycle.
- Define targeting edits before an event as an exact invitation refresh: add newly eligible invitees and remove still-`unknown` rows that no longer match, while preserving any recorded attendance response.
- Allow targeting edits after an event starts for live visibility and optional notifications only; they must not add, remove, or rewrite invitation/attendance rows for that occurrence.

**Out of scope

- A separate invitee/snapshot table.
- Reconstructing missing invitation history for pre-membership-history events, where the database has no status history or reliable invitation source.
- Automatically treating an event with no recorded attendance as a mass absence.
- Rebuilding historical role, voice-part, or event-target changes that the database never recorded.

### Functional Requirements

1. **Invitation locking:** before `start_date`, the attendance screen and targeting edits may reconcile the provisional invitations. Once the event has started, lock the eligible invitation set once, set `invitations_locked_at`, and use those rows rather than recalculating from changed live targeting.
2. **After the event:** if invitations have not already been locked, the job must create rows for memberships that were active and eligible at `event.start_date`; it must not add rows from current targeting after `invitations_locked_at` exists. Only when at least one reliable non-`unknown` attendance exists should it mark remaining `unknown` rows as `absent` with source `after-event`. This is an automatic response classification, not an attendance lock; later corrections remain allowed.
3. **Late joiners:** a singer who joins before the event starts is eligible for that event; a singer who joins after it starts is not. A singer archived after the event remains eligible if their event-start status was active.
4. **Targeting:** ensemble, direct-user, role, and voice-part targeting must be applied when invitations are locked. Existing attendance responses must never be deleted or replaced by this calculation.
5. **Historical events:** events before membership-status history must continue to use the existence of an attendance row as the historical evidence, matching the original reporting rule. Current `event_member_targets` must not remove those singers from reports.
6. **Stored-invitation reads:** once `invitations_locked_at` is set, `AttendanceController`, `AttendanceReportController`, `AttendanceReport`, and event attendance counts must use the event’s attendance rows as the invitation set and must not re-evaluate current targeting for the denominator. Before locking, live attendance may use event-start eligibility.
7. **No attendance signal:** an event with no non-`unknown` attendance still gets its invitations locked. Its eligible singers receive `unknown` rows, but those rows are not automatically changed to `absent`; this records who was invited without claiming who attended.
8. **Legacy era #1:** for events before membership-status history, retain the existing attendance rows as the complete evidence of the invitations. Do not create rows for singers who have no historical attendance record, and do not apply current targeting to remove an existing historical row.
9. **Legacy era #2:** for events at or after `MembershipStatus::HISTORY_TRACKED_FROM` that have not yet been invitation-locked, backfill one `unknown` attendance row for every membership that the historical status, event ensemble, and available targeting data identify as eligible at `event.start_date`. Existing responses remain unchanged.
10. **Backdated invitation locking:** mark backfilled events as invitation-locked using their historical event end/start time as the lifecycle cutoff, while keeping the inserted row’s audit timestamps truthful and identifying inferred rows with a dedicated source value.
11. **Idempotency:** rerunning the job or backfill must not create duplicates, change a manually recorded response, add invitation rows after `invitations_locked_at`, or change a locked event’s invitation set.
12. **Pre-event targeting edits:** while an occurrence has not started, its invitations must be reconciled to the latest ensemble and member-target selection. Remove only rows that are still `unknown`; retain any row with a recorded response so attendance evidence is never destroyed.
13. **Invitation-lock marker:** when a started occurrence first captures its invitations, set `invitations_locked_at` after the insert succeeds. Later attendance-page loads and target edits must not add rows from the new live targeting.
14. **Post-start targeting edits:** once an occurrence has started, lock the invitations using the target configuration that existed before the edit, then allow the target rows to change for live visibility and notification purposes without changing attendance rows. A locked occurrence follows the same no-invitation-mutation rule.
15. **Recurring events:** apply the lifecycle rule per occurrence. Future occurrences may reconcile their invitations to the new targeting; started or locked occurrences may update live target rows but retain their stored invitation rows.
16. **Notifications:** an update notification may use the new live targeting, but sending it must not be treated as evidence that a singer belongs to the locked invitation set.

### Potential Issues to Review

- The hourly job only sees a recent event window; a failed worker or outage could leave invitations unlocked. The implementation should be retry-safe, and the one-time backfill should cover already-completed events rather than relying on the narrow window.
- Current event target rows do not contain historical versions. The target-update path must capture rows from the pre-edit configuration before applying a post-start edit; changes made through an unhandled write path or before deployment cannot be reconstructed.
- Removing pre-event invitees can conflict with attendance already recorded early. The plan preserves any non-`unknown` response, so the locked invitation set may contain an evidence-based exception to the latest targeting rather than deleting attendance history.
- `MarkAbsencesAfterEvents` and `SendAttendanceReports` are separate hourly jobs. A report must not run before invitations are locked; use `invitations_locked_at` together with the existing reliable-attendance/report trigger rather than treating response classification as locked.
- An event can have locked invitations but no attendance conclusion. Its `unknown` rows show the invited/eligible denominator, while present and absent totals remain incomplete until a reliable attendance signal or manual updates exist. The response rows remain editable after the job runs.
- The two historical eras cannot be made equally authoritative: era #1 can only preserve existing attendance records, while era #2 can derive eligibility from status history. Reports must retain that limitation even after queries are unified.
- Creating one attendance row per eligible singer increases the `attendances` table at roughly invitation-set scale. The existing unique index and bulk/idempotent insert should keep this bounded and safe.
- Recurring occurrences must lock invitations independently. Changing a repeat series must not rewrite attendance rows for an occurrence whose invitations are already locked.
- Rescheduling an occurrence after invitations are locked can change the lifecycle cutoff. Treat the locked invitations as authoritative and either reject the reschedule or define an explicit re-open operation rather than silently recalculating them.

# Technical Design

### Current Implementation

- `app/Jobs/MarkAbsencesAfterEvents.php` scans events ending in the last 90 minutes, requires at least one non-`unknown` attendance, and updates existing `unknown` rows to `absent` with source `after-event`.
- `app/Console/Kernel.php` schedules `MarkAbsencesAfterEvents` and `SendAttendanceReports` hourly.
- `app/Models/Event.php::createMissingAttendanceRecords()` currently creates rows from `considered_memberships()` and has no invitation-lock marker.
- `app/Http/Controllers/EventController.php` updates normal events and can bulk-update ensembles; `app/Http/Controllers/RecurringEventController.php` updates one occurrence or a repeat range.
- `app/Models/Membership.php::scopeConsideredForEvent()` uses recorded non-unknown attendance for pre-history events and event-time active membership plus `forMemberTargets()` for newer events. `isConsideredForEvent()` mirrors that logic for loaded collections.
- `app/Http/Controllers/AttendanceController.php` calls `createMissingAttendanceRecords()` when the attendance page opens.
- `app/Http/Controllers/AttendanceReportController.php` uses `isConsideredForEvent()`, while `app/Mail/AttendanceReport.php` and event attendance count methods use `considered_memberships()`.
- `app/Models/Traits/HasMemberTargets.php` evaluates current target rows, roles, voice parts, and current membership status; it has no historical target versioning.
- `attendances` already has a unique `(event_id, membership_id)` index, added by `database/migrations/2026_09_23_144331_add_event_membership_unique_indexes_to_rsvps_and_attendances.php`.

### Key Decisions

- **Use attendance rows as the invitation record.** This avoids a second invitation table and fits the existing UI, mail, and report queries. A row means the singer was included in that event’s locked invitations; `unknown` means the attendance outcome has not been established.
- **Normalize the status-history era with a backfill.** For events after `MembershipStatus::HISTORY_TRACKED_FROM`, convert the existing status-based consideration result into idempotent `unknown` attendance rows and lock invitations at the historical cutoff. For earlier events, lock only the existing attendance rows because missing invitation history cannot be reconstructed.
- **Keep audit time separate from event time.** Use `invitations_locked_at` to record the historical cutoff for migrated events, but do not falsify `attendances.created_at` or `updated_at`; use a source such as `historical-backfill` to identify inferred invitation rows.
- **Separate invitation locking from attendance classification.** `invitations_locked_at` records that the event-start invitation set has been captured. There is no attendance-finalization state: the job may classify remaining `unknown` rows as `absent` when evidence exists, and admins/team members may later correct any response.
- **Capture event-time membership state.** Use the existing `activeAt($event->start_date)` behavior, ensemble membership, and targeting rules for post-history events. Do not use current active status as a substitute for event-time status.
- **Do not invent absences.** Events without a non-`unknown` response have their invitations locked with `unknown` rows and are not treated as mass absences.
- **Treat targeting as lifecycle-dependent.** Before `start_date`, reconcile invitations to the latest targets and remove only `unknown` rows that became ineligible. At or after `start_date`, lock the pre-edit invitations before changing target rows; later target changes affect visibility and notifications only.
- **Make writes idempotent.** Insert missing rows with an insert-ignore/upsert-style operation protected by the existing unique key, then update only rows whose response is still `unknown`.

### Proposed Changes

1. Add a nullable `invitations_locked_at` column to `events` through a Laravel migration. Follow the project’s existing date/casting conventions in `Event`, and set it for historical backfill rows using the historical cutoff. Do not add a separate attendance-finalization column.
2. Add the tenant-aware, chunked `app/Console/Commands/BackfillHistoricalInvitations.php` command. It must be rerunnable and should:
   - Mark pre-history events as invitation-locked without synthesizing missing attendance rows; existing attendance rows remain their complete invitation evidence.
   - For post-history events, calculate the same `forEvent($event)->activeAt($event->start_date)` invitation set used by the historical status-based reports, insert missing `unknown` attendance rows with `source = historical-backfill`, and leave all existing responses untouched.
   - Set `invitations_locked_at` to the event’s historical end/start cutoff only after the row inserts succeed.
   - Process tenants and events in chunks, use the unique `(event_id, membership_id)` index for idempotency, and provide a safe rerun path after partial failure.
3. Refactor `Event::createMissingAttendanceRecords()` or extract a clearly named invitation helper so it can:
   - Build the pre-start invitation set from `Membership::forEvent($event)->activeAt($event->start_date)` for post-history events.
   - Keep pre-history events on the existing attendance-row fallback rather than synthesizing a false historical invitee list.
   - Insert only missing `(event_id, membership_id)` rows with response `unknown`.
   - When the event has started, lock invitations once and set `invitations_locked_at`; afterward, stop adding rows from current targeting.
   - Stop adding new invitation rows once `invitations_locked_at` is set, while still allowing response edits.
4. Extend `MarkAbsencesAfterEvents::handle()` so each candidate event is processed in a tenant-aware transaction:
   - If `invitations_locked_at` is null, populate the event-time eligible attendance rows even when the event has no known attendance response, then set the invitation-lock marker.
   - If invitations are already locked, use the existing rows and do not recalculate membership or targeting eligibility.
   - If at least one non-`unknown` response exists, convert remaining `unknown` rows to `absent` with `source = after-event`.
   - Do not set an attendance-finalization marker; the invitation-lock marker is written after invitation insertion succeeds, and response classification remains editable.
   - Leave existing present, late, deemed-absent, manual, QR, and kiosk responses untouched.
5. Update `Membership::scopeConsideredForEvent()` and `isConsideredForEvent()`:
   - Make the invitation-locked branch the common path for both historical eras: consideration is based on whether an attendance row exists for the event, not current roles, voice parts, statuses, or target rows.
   - Retain a temporary legacy fallback only for events not yet processed by the backfill, with the original pre-history row-existence behavior and no current-target filter.
   - For an unstarted or unlocked newer event, retain event-start eligibility for live attendance screens.
   - For a started and invitation-locked event, use attendance-row existence regardless of whether unknown responses have been automatically classified.
   - Keep query and loaded-collection behavior equivalent.
6. Ensure `Event` count helpers, `AttendanceReportController`, and `AttendanceReport` inherit the locked-invitation behavior through the updated scopes. Review `SendAttendanceReports` so it cannot send a report before the invitation-lock marker is set; preserve its existing QR/kiosk/reliable-attendance trigger and avoid duplicate-report behavior.
7. Change the candidate-event query so the job can lock invitations without known attendance; retain the known-attendance condition only for automatic absence conversion. Keep the existing hourly schedule for new events, while the historical backfill handles older events outside the processing window.
8. Add a lifecycle-aware targeting reconciliation boundary around `EventController::update()`, `EventController::bulkUpdate()`, and `RecurringEventController::update()`:
   - For an unstarted occurrence, apply the new targeting and reconcile attendance rows to it, adding missing `unknown` rows and deleting only now-ineligible `unknown` rows.
   - For a started but unlocked occurrence, populate its invitations from the pre-edit targeting and set `invitations_locked_at` before `syncTargetingOnOccurrence()` or the equivalent repeat update changes live target rows.
   - For a started and invitation-locked occurrence, update only live target relationships and never mutate attendance rows; response corrections remain allowed.
   - For `syncTargetingToRepeats()`, evaluate each child occurrence independently instead of treating a whole series as having one lifecycle state.
9. Keep update notifications based on the new live targeting, but ensure notification recipient calculation is not reused as the invitation calculation. Add authorization/validation for any lifecycle-specific update decision without introducing an admin-choice prompt for this policy.

### Architecture Diagram

```mermaid
graph LR
    S[Hourly scheduler] --> J[MarkAbsencesAfterEvents]
    U[Admin target edit] --> G[Lifecycle boundary]
    G -->|before start| C[Reconcile invitations]
    G -->|after start| V[Update visibility only]
    C --> A[Invitation rows]
    J --> C
    C --> F[Invitation lock marker]
    V --> T[Live target rows]
    A --> R[Attendance screens and reports]
    F --> R
    H[Membership status history] --> C
```

The targeting lifecycle boundary locks invitations before live target rows can change them. Before `start_date`, target edits reconcile the provisional rows; after `start_date`, the pre-edit invitations are locked and `invitations_locked_at` prevents later page loads from adding rows from visibility-only targets. The hourly post-event job performs the lock and optional absence classification; all report paths then read stored attendance rows. Invitation locking does not assert an attendance outcome: rows may remain `unknown` when no reliable signal exists, and all response rows remain correctable. Legacy events bypass current targeting and retain their recorded-attendance interpretation.

### Risks and Mitigations

- **Targeting edits before start:** exact replacement can remove an invitee who was never recorded, but it must not delete an existing attendance response. Preserve non-`unknown` rows and make the exception visible in the implementation and tests.
- **Targeting edits after start:** if the old invitation set is not locked before target rows change, the hourly job cannot reconstruct it. Route every supported targeting write through the lifecycle-aware boundary, set `invitations_locked_at`, and keep a fallback limitation for legacy or bypass writes.
- **Invitation-lock races:** concurrent attendance-page loads or target edits must lock or otherwise serialize the first lock so two calculations cannot create conflicting invitation sets.
- **Recurring series edits:** a series-level change may affect future and past children differently. Partition occurrences by start/locked state so future invitations can reconcile while a started invitation set remains unchanged.
- **Unknown attendance outcomes:** locked invitations can still have incomplete present/absent totals when no attendance signal exists. Keep `unknown` distinct from `absent` in reports and do not infer absence from an empty invitation capture.
- **Concurrent job runs:** use the unique index plus idempotent inserts and a transaction; never use a delete-and-recreate operation.
- **Partial failure:** write `invitations_locked_at` only after invitation rows are inserted so a retry can safely finish locking and absence updates; the historical backfill must use the same ordering and chunk-level retry behavior.
- **Large events:** use bulk inserts and avoid loading all attendance rows into PHP where a query can perform the operation.
- **Tenant leakage:** keep the existing group-by-tenant initialization and verify tenant cleanup even when an event fails.

# Testing

### Validation Approach

Use the existing Pest feature-test style and factories. Run the focused job, attendance-controller, attendance-report-controller, mail-report, and event-report tests after implementation, then run the full suite as a follow-up.

### Key Scenarios

- `tests/Feature/BackfillHistoricalInvitationsTest.php`
  - Pre-history events are invitation-locked using only existing attendance rows, with no synthesized rows for memberships whose attendance was never recorded.
  - Post-history events receive one idempotent `unknown` row per membership returned by historical event eligibility, with `source = historical-backfill`.
  - Existing responses, source values, and audit timestamps are not overwritten by the backfill.
  - A rerun after partial failure completes missing rows and invitation locking without duplicates.
  - Tenant processing cannot insert rows for another tenant’s event.

- `tests/Feature/MarkAbsencesAfterEventsJobTest.php`
  - An event with one real attendance record receives missing eligible singers as `unknown`, then those rows become `absent` with `after-event`.
  - An event with no recorded attendance still locks invitations with eligible singers as `unknown`; it receives no automatic absences.
  - A singer who joined after event creation but before `start_date` is included.
  - A singer who joined after `start_date` is excluded.
  - A singer active at `start_date` but archived later is included.
  - Ensemble, direct-user, role, and voice-part targeting are respected at capture time.
  - Existing `present`, `late`, `late_deemed_absent`, and manually recorded `absent` responses are unchanged.
  - Running the job twice creates no duplicate rows, does not change `invitations_locked_at` unexpectedly, and does not prevent later response corrections.
  - Events across multiple tenants still lock only their own invitation rows.
  - An event with no non-`unknown` attendance locks its invitations, retains `unknown` responses, and does not create a mass absence list.

- `tests/Feature/Http/Controllers/AttendanceControllerTest.php`
  - Opening an unlocked attendance page still creates the live event-eligible rows.
  - The first started-event load sets `invitations_locked_at`, and later loads do not add singers from changed live targets.
  - Opening a locked event does not add a newly eligible membership after invitations have been locked.

- `tests/Feature/Http/Controllers/AttendanceReportControllerTest.php` and existing attendance report tests
  - A locked event continues to include a singer whose current role, voice part, status, or target match changed afterward.
  - Query and loaded collection paths return the same considered singer IDs.
  - A pre-membership-history event still includes recorded attendance even when current targeting no longer matches.
  - New members are counted in the denominator only when their locked invitation/attendance row exists.

- `tests/Feature/Http/Controllers/EventControllerTest.php` and recurring-event update tests
  - Before an event starts, changing targets adds newly eligible `unknown` rows and removes only ineligible `unknown` rows.
  - A pre-event recorded response is preserved even if the singer is removed by the new targeting.
  - After an occurrence starts, the old targeting is captured before the edit and the target relationships can change without changing attendance rows.
  - After invitation locking, targeting changes affect visibility/notification recipients only and do not alter the locked invitation set or report totals.
  - Series updates apply the rule separately to future, started, and invitation-locked occurrences.

- `tests/Feature/SendAttendanceReportsJobTest.php` and `tests/Feature/Mail/AttendanceReportTest.php`
  - Reports are not sent before invitations are locked and the existing report trigger is satisfied.
  - A sent report uses the locked invitation set and includes the correct absent/present totals.
  - Existing QR/kiosk filtering and recipient preferences remain unchanged.

### Edge Cases

- The historical backfill is interrupted after a chunk of rows is inserted but before `invitations_locked_at` is written.
- A first invitation lock is interrupted before `invitations_locked_at` is written and then retried.
- A job retry occurs after rows are inserted but before the invitation-lock marker is written.
- A job retry occurs after invitations are locked with only `unknown` responses; later response edits remain possible.
- Two job executions overlap for the same event.
- A recurring event occurrence is invitation-locked while another occurrence remains editable.
- A locked occurrence is rescheduled after its original start time; verify that its invitations are not silently recalculated.
- A targeted singer loses membership status, role, or voice part after the event.
- A targeting write bypasses the lifecycle boundary before the hourly job runs; verify the documented limitation rather than claiming historical accuracy the schema cannot provide.
- An event falls outside the 90-minute processing window because the worker was unavailable; verify the selected catch-up behavior.

# Delivery Steps

###   Step 1: Create the invitation lock and pre-event reconciliation
Upcoming events maintain an exact invitation set, and started events retain that set while attendance responses remain editable.

- Add nullable `invitations_locked_at` to `events` and follow the existing `Event` casting conventions; do not add an attendance-finalization field.
- Refactor `Event::createMissingAttendanceRecords()` or extract a shared helper for event-start eligibility and idempotent `unknown` attendance rows.
- Reconcile unstarted invitations to current targeting by adding newly eligible singers and removing only still-unknown rows that became ineligible.
- Lock invitations when an occurrence starts and prevent later attendance-page loads from adding rows from changed targeting.
- Cover late joiners, event-start status, archived-after-event members, response preservation, duplicate prevention, and later response correction.

###   Step 2: Make the post-event job lock invitations and classify unknown responses
The existing post-event job locks any remaining event invitations before optionally marking unknown responses absent.

- Preserve tenant grouping and the existing candidate-event processing behavior.
- Insert missing event-start eligible `unknown` rows and set `invitations_locked_at` after successful insertion, including events with no attendance signal.
- Update only remaining `unknown` rows to `absent` with `source = after-event` when reliable attendance evidence exists.
- Keep recorded responses editable and make retries, partial failures, overlapping runs, recurring occurrences, and the unique index safe.
- Verify that report delivery cannot run before invitations are locked while retaining existing QR/kiosk and recipient behavior.

###   Step 3: Normalize historical invitations and report reads
Historical events use attendance rows as their stable invitation evidence without inventing unavailable pre-history invitations.

- Add the tenant-aware, chunked, rerunnable `BackfillHistoricalInvitations` command.
- Preserve only existing attendance evidence for pre-history events; for later events, backfill status-history-eligible memberships as `unknown` rows with `source = historical-backfill`.
- Backdate the invitation lock marker for inferred historical locks while keeping attendance audit timestamps truthful.
- Update membership scopes, attendance controllers, event counts, mail reports, and sent reports to read locked invitation rows without applying current targeting retroactively.
- Cover both historical eras, partial failure, reruns, tenant isolation, query/collection parity, and later membership or targeting changes.

###   Step 4: Apply lifecycle-safe targeting changes to recurring and started events
Administrators can change live event visibility without changing invitations or attendance records for started occurrences.

- Update normal, bulk, and recurring targeting writes so unstarted occurrences receive exact invitation reconciliation.
- Capture and lock the pre-edit invitation set before changing targets on a started but unlocked occurrence.
- Let post-start target changes affect visibility and optional notification recipients only; never add, remove, or rewrite locked attendance rows.
- Apply the policy independently to future, started, and locked recurring occurrences.
- Test add/remove behavior, recorded-response preservation, post-start visibility-only edits, notification separation, rescheduling safeguards, and recurring-series boundaries.