# 01: Create the invitation lock and pre-event reconciliation

**What to build:** Upcoming event occurrences maintain an exact invitation set from their current eligibility rules, while started occurrences retain the invitation set captured at their start. Attendance responses remain editable throughout the lifecycle.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] An event occurrence has a nullable invitation-lock timestamp that records when its invitation set became authoritative, without introducing a separate attendance-finalization state.
- [ ] Before an occurrence starts, the latest ensemble and member-target selection adds newly eligible singers and removes only still-`unknown` invitation rows that are no longer eligible.
- [ ] Existing recorded responses are preserved when pre-event targeting removes a singer from the current eligible set.
- [ ] A singer who joins before the event starts is eligible, while a singer who joins after it starts is not; membership status is evaluated at event start.
- [ ] A singer who was active at event start remains eligible if archived later.
- [ ] Missing invitation rows are inserted idempotently, and opening attendance for a started or locked occurrence cannot add rows from later targeting changes.
- [ ] Regression coverage verifies late joiners, event-start status, response preservation, duplicate prevention, and later response correction.