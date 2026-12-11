# Activities - Tasks

## Specification baseline

- [x] Record approved screens, with Home E as the sole selected Home design.
- [x] Replace outdated pre-run/live layouts with the approved map layouts.
- [x] Specify recovery including approved subtitle, device status and Save/Discard actions.
- [x] Align requirements and verification with approved layouts and prior empty-state behavior.

## Core and recording

- [x] Implement session model, segmented route validation and source provenance.
- [x] Implement elapsed/moving time, distance, average pace/speed, splits, weekly totals and records.
- [x] Test calculations with independent expected values and rejected/gap/stationary GPS fixtures.
- [x] Add per-account durable draft storage, pause checkpoints and idempotent save/recovery.
- [x] Add permission, service availability, GPS quality and offline-map handling.

## Approved screens

- [x] 01: Home E, live totals, mint chart, location toggle, three accordions and empty/loading/error states.
- [x] 02/13: Choose activity and permission explanation with manual fallback.
- [x] 03: Full-map pre-run, Type selector, upper-left signal and bottom Start.
- [x] 04/05: Top stats row, icon Pause/Resume, map and bottom Finish.
- [x] 06: Finish confirmation, retry and duplicate-submit protection.
- [x] 07/08/09: Result, filtered date-grouped History and Detail with splits/private note.
- [x] 10: Personal records, eligibility and weekly chart; View all navigation from Home.
- [x] 11: Story preview, four filters, three backgrounds and explicit export.
- [x] 12: Manual form validation, source label, note limit and no-route fallback.
- [x] 15: Approved Recovery layout, finalize recovered portion and confirmed discard.
- [x] Weak GPS: integrate accessible state into approved live signal control.

## Verification and release

- [ ] Compare all implemented screens with the approved reference register.
- [ ] Verify 320px layout, safe areas, larger text, icon labels and reduced motion.
- [ ] Verify interruption/offline persistence, account switching, deletion and access denial.
- [ ] Verify start/pause/resume/finish/history and background behavior on real Android.
- [ ] Record evidence in verification.md; run relevant typecheck/lint/tests.
- [ ] Complete the implementation checklist only after evidence exists.

## Deferred integrations

- [ ] Scope Health Connect/HealthKit adapters and watch-source/last-sync labels separately.
- [ ] Decide whether GPX or Strava export is needed; no automatic Strava sync in V1.
