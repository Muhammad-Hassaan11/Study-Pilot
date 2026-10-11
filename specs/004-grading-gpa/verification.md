# Phase 4 implementation evidence

Date: 2026-10-04. Status: implemented and verified in the local guest preview; public-release conditions below remain open.

| Requirement | Implementation and evidence |
|---|---|
| P04-FR-001–004 | Named versioned systems, percentage/4/10/custom scales, complete lower-threshold bands, monotone points, unique labels, optional reviewed labelled example, no university inference, raw and tested half-up policies. Boundary tests cover 84.5, 100, 79.95 and all hundredths across 0–100. |
| P04-FR-005 | Immutable versions, reviewed active-course application, raw-score preservation and explicit completed-course remapping with old/new preview and attribution history. Tests show old completed A− remains unchanged until explicit remap to A. |
| P04-FR-006–009 | Assessment CRUD, optional dates and increments, exact positive weights, blank/zero distinction, invalid total explanations and secured-versus-graded-average separation. Planner completion never awards scores. |
| P04-FR-010–013 | Saved raw/grade/semester targets, tested rounding inverse, exact weighted requirement, qualified secured/unreachable/final states, sufficient upward rounding and discrete mark minimums. Fixture produces 73.34%, 74/100 and 80.4%; grade threshold 79.5 does not lower a raw 80 target. |
| P04-FR-014–015 | Accessible earned/needed/surplus/lost chart, nonnegative segments, final raw/mapped marks, label, points and rule version. Browser assertion verifies the exact 36/44/16/4 geometry labels. |
| P04-FR-016–018 | Exact credit-weighted GPA, visible exclusion reasons and coverage, version-lineage compatibility, final/partial distinction and full-precision goal comparison. Tests verify 31.34/9 → 3.48 and raw 3.496 does not achieve 3.50. |
| P04-FR-019–021 | Course planner and semester targets, settings/rule management, canonical Overview result, unsupported-policy declarations, guest persistence, account denial, stale form rejection and explicit reload/review recovery. |

The 22 passing domain tests cover mathematical fixtures, draft weight totals, missing credits, no scored work, sole/multiple remaining assessments, zero scores, percentage-only behavior, invalid rules, scale changes, preserved versions, exact comparisons and account-scoped persistence. Browser journeys exercise assessment entry, target entry, rule review/save, reload, final/partial GPA transitions, failed saves, and a stale draft after a background refresh. Existing planner browser regression tests remain part of the suite.

Visual review covered desktop and 320px screenshots. Both academic pages also pass automated page-level reflow checks at 320px with doubled computed text sizes. Charts have explicit text equivalents. Long semester tables use a labelled internal scroll region.

The fixed model supports at most two decimal input places for raw marks/weights/requirements/credits/boundaries and four for grade points/GPA goals. Custom GPA scales accept maxima up to 1000. Incompatible systems are not converted. An explicit institution-policy exception suppresses definitive target and GPA claims. Historical raw-score corrections are deliberate assessment edits and continue using the selected saved rule version.

## Remaining public-release conditions

- Phase 1 Google linking is not implemented; preservation through that linking flow therefore remains unverified. Guest-account privacy, persistence and deletion tests pass.
- P04-SC-003 requires 9/10 representative students to interpret remaining work and final/partial GPA within one minute. No participant study has been conducted or claimed.
- Product-wide constrained-network performance and a full assistive-technology audit remain launch validation. Course-category rules, bonus/hurdle exceptions, cumulative GPA and scenario optimization remain expressly deferred.
