# Activities - Implementation Plan

**Input:** [approved design register](design.md#1-approved-reference-register).
Mobile implementation is available from Workspace → Activities. See verification.md for evidence.

## Architecture

Keep the feature in mobile/src/features/activities, separate from features/wellness.
Use model/calculation modules for distance, time, pace, splits, quality, week totals and records;
a recorder with platform GPS/background adapters; account-scoped storage; permission handling;
provider/state; reusable map, metrics, signal, accordion and Story components.

Proposed Expo routes (confirm conventions before coding):
activities; activity-type; activity-permission; activity-ready; activity-live; activity-recovery;
activity-result; activity-history; activity-detail; activity-records; activity-story; activity-manual.
Recording, paused and finish sheet are states of the same live route.

## Delivery sequence

1. Build validated session/segment model, elapsed/moving-time arithmetic, splits and records.
2. Implement durable local drafts, interruption checkpoints, recovery and idempotent finalize.
3. Implement Home E, empty/loading/error states, inline accordions and location control.
4. Implement chooser, permission explanation/manual path and full-map pre-run.
5. Implement approved live stats/map controls, pause and finish sheet.
6. Implement Recovery with exact approved metrics/status/map/copy/action order.
7. Implement Result, History, Detail, records, manual entry and private-note/deletion flows.
8. Implement Story editor with four filters, background picker and platform export.
9. Verify native background recording, persistence, accessibility, privacy and approved layouts.
10. Separately scope health/watch adapters and optional GPX/Strava integrations after V1.

## Contracts and decisions

Phone GPS is the first source. Save locally while recording; backend synchronization is a
separate state and cannot imply data is safely stored before a durable local write succeeds.
Keep existing route segments immutable through styling. Preserve recording gaps. No road snapping.

Persist pause/elapsed checkpoints so interruption cannot count downtime as moving time.
Save draft finalizes the recovered portion; double-taps/retries use the same stable ID.
Manual totals count in weekly distance but do not invent segment records.

Home accordions and dedicated History/Records pages coexist through View all links.
Use consistent Sunday-Saturday week boundaries in the user timezone. Map provider, native
background APIs and installed framework versions must be inspected before code is written;
preserve provider attribution when maps are rendered or exported.

## Verification strategy

Use hand-calculated metrics and independent fixtures for math/state transitions; simulate
offline, interruption, denied access, GPS gaps and account switching. Compare screen captures
against the specific approved panels, not other preview variants. Complete real Android
start/pause/resume/finish/reopen/history/export flow before declaring implementation done.
