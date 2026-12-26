# 02: Make the post-event job lock invitations and classify unknown responses

**What to build:** The existing post-event processing captures the complete event-start invitation set before it optionally classifies unrecorded responses as absent, so retries and overlapping runs cannot change the invitation denominator or overwrite manual attendance records.

**Blocked by:** 01: Create the invitation lock and pre-event reconciliation

**Status:** ready-for-agent

- [ ] Each eligible, not-yet-locked event occurrence receives missing `unknown` invitation rows based on event-start membership, ensemble, and targeting eligibility.
- [ ] The invitation-lock timestamp is written only after invitation inserts succeed, including when the event has no reliable attendance signal.
- [ ] If at least one reliable non-`unknown` response exists, remaining `unknown` rows are changed to `absent` with the automatic after-event source; otherwise they remain `unknown`.
- [ ] Existing present, late, deemed-absent, manually recorded, QR, and kiosk responses are not overwritten.
- [ ] Reruns, partial failures, overlapping executions, recurring occurrences, and multi-tenant processing are safe and do not create duplicate invitation rows or add rows after locking.
- [ ] Reports cannot run from an event before its invitations are locked, while existing reliable-attendance and recipient behavior remains intact.
- [ ] Regression coverage verifies late joiners, archived-after-event members, targeting, no-signal events, response preservation, retries, overlap safety, and tenant isolation.