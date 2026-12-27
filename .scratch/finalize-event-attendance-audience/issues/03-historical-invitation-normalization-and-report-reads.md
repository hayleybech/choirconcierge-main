# 03: Normalize historical invitations and report reads

**What to build:** Historical events use stable attendance rows as their invitation evidence, allowing reports, counts, attendance screens, and mail to use one locked-invitation read model without applying current membership or targeting state retroactively.

**Blocked by:** 01: Create the invitation lock and pre-event reconciliation

**Status:** ready-for-agent

- [ ] A tenant-aware, chunked, rerunnable backfill locks pre-history events using only their existing attendance evidence and does not synthesize missing invitation rows; it must replace the current pre-history early return so every pre-history event is left with a non-null invitation lock.
- [ ] For events in the membership-status-history era, the backfill inserts one idempotent `unknown` row for each membership eligible at event start and marks inferred rows with a dedicated historical source.
- [ ] Historical locks use the event lifecycle cutoff while inserted rows retain truthful audit timestamps; existing responses, sources, and timestamps are unchanged.
- [ ] Partial backfill failure can be rerun to finish missing rows and then write the invitation-lock timestamp without duplicates.
- [ ] Locked events are considered from attendance-row existence in both query and loaded-collection paths, regardless of later role, voice-part, status, or targeting changes.
- [ ] Pre-history reporting continues to include recorded attendance even when current targeting no longer matches, while still acknowledging that unrecorded historical invitations cannot be reconstructed.
- [ ] Attendance screens, reports, event counts, mail reports, and sent-report guards use the locked invitation set consistently.
- [ ] Regression coverage verifies both historical eras, query/collection parity, tenant isolation, backfill reruns, later membership changes, targeting changes, and report delivery timing.