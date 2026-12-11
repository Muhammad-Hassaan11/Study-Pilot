# Activities - Verification Matrix

**Status:** Mobile Activities implementation tested on Expo web. Android bundle export and native prebuild succeeded. Device release gates remain open.

| ID | Required verification | Evidence |
| --- | --- | --- |
| ACT-001 | Chooser, permission grant/deny/settings, usable GPS fix before start | Pending device flow |
| ACT-002 | Network loss retains local recording and recoverable data | Pending device/persistence test |
| ACT-003 | Preparing/weak/unavailable/paused/saving/error states | Pending screen captures |
| ACT-004 | Field curves, road bends, GPS jumps, pause/gap segment boundaries | Pending independent fixtures/device trace |
| ACT-005 | 2.40 km / 900 moving seconds = 6:15/km; Cycle = 9.6 km/h; unknown at zero distance | Pending calculation/UI tests |
| ACT-006 | Two-minute pause increments elapsed only; resume never bridges paused movement | Pending clock/state/device tests |
| ACT-007 | Kill/reopen/checkpoint/save/retry; one saved activity; back preserves draft | Pending integration/device test |
| ACT-008 | Cross-account denial and explicit user-only sharing | Pending authorization/export test |
| ACT-009 | Delete cleans route and recalculates summaries/records | Pending persistence test |
| ACT-010 | Deferred watch adapter preserves provenance and avoids overwrite | Deferred contract test |
| ACT-011 | Four filters x three backgrounds; photo retention; trace gaps; no-route fallback; cancel | Pending Story captures/export |
| ACT-012 | Home E; matching weekly totals; empty/loading/error; dropdowns and View all | Pending UI/data tests |
| ACT-013 | Pre-run Type selector, full map, signal upper-left, Start bottom | Pending approved-image comparison |
| ACT-014 | Live stats/top-map icons/bottom Finish; paused state and finish sheet behavior | Pending state/UI comparison |
| ACT-015 | Result/History/Detail/Records/Manual/Recovery matching approved panels | Pending full-flow evidence |

## Implementation evidence

- TypeScript and scoped Activities ESLint checks pass. The full mobile lint command reports existing effect-state errors in study/offline-status.tsx and wellness/workout-detail.tsx.
- Model fixtures pass for validated GPS distance, pause/gap handling, splits, weekly totals and the 2.40 km / 900 second example.
- Playwright exercised the normal Workspace entry, manual save, encrypted local reload, detail, Story editor, simulated GPS start/pause/resume and recovery.
- Android Hermes export succeeded. Native prebuild generated fine location, background location and foreground service location permissions.
- ADB reported no attached device. Outdoor accuracy, screen-lock recording, battery behavior, native share and OS permission flows require device verification. No cloud route service is enabled.

## Visual acceptance checklist

- [ ] Home is **E only**, with diagonal green bands, slanted numeral and mint bars.
- [ ] First use uses E styling, real zeros and no fabricated bars/routes/achievements.
- [ ] Home location switch, accordions and dedicated History/Records navigation work.
- [ ] Chooser/permission/pre-run match approved references and retain selected activity.
- [ ] Live has Distance/Elapsed/Avg pace, upper-left signal, upper-right Pause/Resume and bottom Finish.
- [ ] Finish sheet has the approved heading and both actions; paused finish still confirms.
- [ ] Result/detail/history/records match their designated panels and use correct metrics.
- [ ] Manual entry has validation, date, note limit, duplicate guard and no invented trace.
- [ ] Story has Classic default, four filters, three backgrounds and explicit Share.
- [ ] Recovery order includes metrics, device status, map, heading/subtitle and Save/Discard.
- [ ] 320px, large text, safe areas, contrast and accessible icon labels remain usable.
- [ ] Provider attribution is retained on maps/exports where required.

## Release gates

Resolve all data-loss, arithmetic, privacy and essential-accessibility failures. A real Android
device must complete start -> pause -> resume -> finish -> history, plus background/interruption
recovery and export. Preserve existing Wellness behavior. Watch integration is not considered
complete without its own platform/source tests. No runtime gate is marked passed by design approval.
