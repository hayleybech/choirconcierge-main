# 04: Apply lifecycle-safe targeting changes to recurring and started events

**What to build:** Administrators can change live event visibility and notification recipients without changing invitations or attendance records for started occurrences, while future occurrences continue to reconcile invitations to their latest targeting.

**Blocked by:** 01: Create the invitation lock and pre-event reconciliation

**Status:** ready-for-agent

- [ ] Before an occurrence starts, targeting edits reconcile invitations exactly: newly eligible singers are added, still-`unknown` ineligible rows are removed, and recorded responses are preserved.
- [ ] When a started but unlocked occurrence is edited, its pre-edit invitation set is captured and locked before live targeting relationships change.
- [ ] Once an occurrence has started or its invitations are locked, targeting edits affect live visibility and optional notifications only; they never add, remove, or rewrite attendance rows.
- [ ] Notification recipients are calculated from the new live targeting and are not treated as evidence that a singer belongs to the locked invitation set.
- [ ] Recurring-series updates apply the lifecycle rule independently to future, started, and locked occurrences.
- [ ] Rescheduling a locked occurrence cannot silently recalculate its invitation set.
- [ ] Regression coverage verifies pre-event add/remove behavior, recorded-response preservation, post-start visibility-only edits, notification separation, rescheduling safeguards, and recurring-series boundaries.