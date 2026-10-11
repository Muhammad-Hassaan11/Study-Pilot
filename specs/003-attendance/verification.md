# Phase 3 implementation evidence

Date: 2026-10-04. Status: implemented and verified in the local guest preview; public-release conditions below remain open.

| Requirement | Implementation and evidence |
|---|---|
| P03-FR-001 | Separate `/attendance` route, academic periods, risk rows, today's classes, settings and filtered correction history. Browser journey exercises navigation and saved history. |
| P03-FR-002–004 | Stable slot/date or explicit dated occurrence IDs, one explicit status per occurrence, correction/clear and cancellation trail. Domain tests cover same-day distinct sessions, duplicates, future denial and cancelled-class denial. |
| P03-FR-005 | Exact decimal requirement validation, blank versus zero, per-course saved values and new-course-only default. Domain default-scope tests pass. |
| P03-FR-006 | All/Attended/Missed/Unmarked/Cancelled filters, dates/times, future recurrence revisions and preserved original occurrence snapshots. Independent history-preservation test passes. |
| P03-FR-007–010 | Exact rational comparisons and integer floor/ceiling. All nine source fixtures plus today's 19/21 and 18/21 transitions pass. Defining inequalities are checked across 35 attended counts, 15 missed counts and six percentage requirements. |
| P03-FR-011–012 | Equal-session/recorded-history qualifications, missing history counts, unsupported-policy suppression, risk sorting, labelled 0–100 bars and requirement markers. Browser fixture checks actual 90% CSS width. |
| P03-FR-013 | Overview uses the same `attendanceSummary` calculation and mutation as Attendance. Browser test verifies matching 18/20 counts after persisted corrections. Quick controls are available on today's Overview classes. |
| P03-FR-014 | Owner is derived from server session. Persisted reopen, duplicate requests, cross-account denial, stale revision denial, failed draft retention, keyboard activation and mobile checks are automated. |

`npm.cmd test` passes 22 domain tests across planner and academics. Phase browser checks pass for keyboard attendance entry/correction, reload, Overview agreement, future disabled controls and 320px viewport both at normal and doubled computed text sizes. Desktop and mobile screenshots were visually reviewed. Final commands and aggregate browser-suite result are also recorded in the prompt history.

Existing planner data upgrades additively. Legacy weekly slots begin tracking on migration day; there is no invented historical attendance. Students can enter missing dated classes explicitly. Period/schedule edits regenerate only applicable future classes; cancelled classes are excluded and restoring them returns to unmarked. Unknown end dates never become a zero remaining-class estimate.

## Remaining public-release conditions

- The Phase 1 Google-link identity-preservation scenario cannot be exercised until Google linking exists. Guest isolation and ownership checks are implemented and tested.
- P03-SC-003 requires a representative student study (9/10 recording and correcting within 30 seconds); it has not been conducted. Automated browser timings are not a substitute.
- Product-wide constrained-device/network measurements, operational account lifecycle policies, and a full assistive-technology audit remain launch work. Tested mobile/text reflow and keyboard controls do not claim universal accessibility certification.

Opening balances, hour weighting, excused/partial attendance and remaining-semester scenarios remain the specification's explicitly deferred capabilities.
