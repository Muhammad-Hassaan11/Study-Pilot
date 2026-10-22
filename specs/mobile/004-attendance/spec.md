# Phase 4: Attendance recording and shortage guidance

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP04  
**Depends on:** Phases 1–3 for course requirements, stable dated occurrences, study timezone, and Overview.  
**Primary screens:** M09

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Record attendance explicitly, correct history, calculate exact current ratios and immediate miss/recovery advice, and connect course/Overview entry points.

**Canonical image sources:** [download (5).png](<../images/download%20%285%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP04-US-001 — Mark the class that actually occurred (P1)

A student records Attended or Missed for an eligible occurrence and can correct or clear it.

**Independent test:** Use two same-course occurrences on one date; update only the selected occurrence and retry safely.

### MP04-US-002 — Understand my attendance risk (P1)

A student sees recorded counts, their own requirement, and mathematically sufficient next-class advice.

**Independent test:** Run all three illustrated fixtures and inspect threshold boundary behavior.

### MP04-US-003 — Set my own requirements (P2)

A student changes a per-course threshold or the default for newly created courses.

**Independent test:** Change the default with two existing courses and verify only a new course inherits it.

## Detailed screen and visual requirements

### M09 — Academic progress: Attendance

**Reference:** Image 2 left.

**V:** Header with logo/wordmark, outlined bell with small orange unread dot, SA avatar. Academic progress title, compact Fall 2026 dropdown, Attendance/GPA planner segmented switch with Attendance selected. Three outlined cards, each title left, large percentage right, counts underneath left, “Required 75%” right, gray-blue “Minimum required: 75%” inset, colored advice strip:

| Course | Count | Percentage | Advice |
|---|---|---|---|
| Calculus II | 18 of 20 attended | 90% | Green check: On track; Can miss the next 4 classes |
| Database Systems | 14 of 18 attended | 77.8% | Orange warning: Cannot miss the next class |
| Physics | 12 of 18 attended | 66.7% | Red alert: Below requirement; Attend the next 6 classes to recover |

Footer “Based on recorded classes.” Full-width Mark attendance button. Overview tab selected.

**B:** Bell opens a real notification center only when available; dot derives from unread records. Mark attendance opens eligible dated occurrences with Attended/Missed/Unmarked correction actions. Future and cancelled occurrences cannot be marked as ordinary held classes. Show missing historical records separately; unmarked is not Missed. Use §7 exact mathematics. Changes save one result per student/occurrence and refresh all views.

**D:** The reference’s minimum-required inset is text, not a visible progress bar. Retain this text and include the inherited proportional 0–100 attendance bar/75% marker with accessible value. Default operational sorting is lowest-margin risk first per Phase 3, so Physics precedes Database then Calculus; screenshot card order remains a reference fixture only. Selecting a course from M08 focuses that card. At enlarged text, advice becomes two lines. Empty, unset requirement, zero minimum, and 100% requirement each have distinct states.

## Exact attendance calculation and fixtures

**MOB-016 B:** Let `A` be explicitly attended occurrences, `M` explicitly missed, `T=A+M`, and `r=requiredPercent/100`. For `T>0`, displayed percentage is `100*A/T`; compare exact values before formatting. Unmarked, future, and cancelled occurrences are excluded. Requirements may be 0–100 inclusive up to supported precision; unset is distinct from zero.

- At/above a positive minimum: immediate misses allowed `floor(A/r − T)`. Verify the last allowed miss still meets the requirement and one more fails.
- Below minimum, for `0<r<1`: consecutive attendances needed `ceil((r*T − A)/(1−r))`.
- Risk label: Below requirement when ratio is below minimum; caution when within five percentage points inclusive; otherwise On track.
- No records: No attendance recorded, no division. Zero minimum: No minimum. 100% with any missed class: no finite recovery claim. Missing minimum: ask for setup.

| Input | Required output | Boundary check |
|---|---|---|
| 18/20, 75% | 90%; 4 immediate misses allowed | 18/24=75%; 18/25=72% |
| 14/18, 75% | 77.8%; cannot miss next class | 14/19≈73.684% |
| 12/18, 75% | 66.7%; next 6 attendances to recover | 18/24=75%; 17/23≈73.913% |

Advice is based on recorded history and consecutive next-class assumptions, not certified institutional eligibility or known term feasibility. Known unmarked past occurrences produce a completeness warning.

## Functional requirements

- **MP04-FR-001:** Render M09 header/bell/period picker, Academic progress title, Attendance/GPA switch, course risk cards, minimum-required inset, textual colored advice, recorded-history footer, Mark attendance action, and Overview selected.
- **MP04-FR-002:** Count exactly one result per student and occurrence; Attended/Missed are counted, while absent record is Unmarked. Future/cancelled/non-held occurrences must not be ordinary marked classes.
- **MP04-FR-003:** Eligible started/past occurrences allow record, correction, and clear with save states. Failed change preserves canonical prior counts; retries do not create additional records.
- **MP04-FR-004:** Use finite course requirement 0–100 inclusive at supported precision up to two decimals. Missing is not zero. Global default changes future course creation only, never saved overrides.
- **MP04-FR-005:** Compute ratio from explicitly recorded A/(A+M) using exact comparisons; display rounding cannot turn a failing threshold into a passing state.
- **MP04-FR-006:** Risk order is lowest margin first; below when p<q, caution when q<=p<=q+5, otherwise On track. Preserve image card styling while correcting its non-risk-sorted example order.
- **MP04-FR-007:** Show proportional 0–100 progress geometry and requirement marker in addition to the reference's text inset, as required by the inherited attendance contract; text alternatives expose exact counts/threshold.
- **MP04-FR-008:** Calculate immediate allowed misses and consecutive attendances using the inherited exact formulas; verify the claimed count succeeds and one additional miss/one fewer attendance fails.
- **MP04-FR-009:** No records shows No attendance recorded; 0% minimum shows No minimum; 100% minimum with a miss cannot promise finite recovery; missing/invalid requirement suppresses advice with setup guidance.
- **MP04-FR-010:** Known unmarked past classes show a separate incomplete-history warning. Advice explicitly relies on recorded classes and consecutive-next-class assumptions; unknown term end must not become known feasibility.
- **MP04-FR-011:** Course detail/Overview links preselect period/course. Saved corrections and requirement changes update both the full list and Overview alert from canonical counts.
- **MP04-FR-012:** History includes occurrence date/time, saved status, and All/Attended/Missed/Unmarked filters. Bell requires real notifications in Phase 8; GPA segment activates with Phase 5.

## Supporting surfaces and validation

Unpictured marking/history uses one labelled row per eligible occurrence with date/time and explicit Attended/Missed/Unmarked actions. History filters do not change the denominator. A requirement editor distinguishes unset from 0%; save errors remain adjacent to the field.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Student/course/dated occurrence identity, attendance result and revision, per-course requirement, default requirement, incomplete-history count, derived risk/prediction.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP04-AC-001 | 18 attended of 20, minimum 75% | Risk is calculated | 90%; On track; four immediate misses allowed; 18/24 meets 75%, 18/25 fails. |
| MP04-AC-002 | 14 of 18, minimum 75% | Risk is calculated | 77.8%; caution; cannot miss next class since 14/19 is below 75%. |
| MP04-AC-003 | 12 of 18, minimum 75% | Risk is calculated | 66.7%; below requirement; six consecutive attendances needed, five insufficient. |
| MP04-AC-004 | Two eligible occurrences on same date/course | One is marked twice | One occurrence has one result and the other remains unmarked. |
| MP04-AC-005 | Existing per-course overrides | Default becomes 80% | Existing courses remain unchanged; a new course inherits 80%. |
| MP04-AC-006 | Two unmarked past occurrences | Advice renders | The recorded ratio stays unchanged and an explicit incompleteness warning accompanies it. |
| MP04-AC-007 | 100% requirement and a prior missed class | Recovery requested | No infinity/NaN or finite recovery promise appears. |

## Edge cases and shared states

T=0; all missed; exact threshold; threshold+5; percentage rounded up from below; q=0/q=100/unset; stale correction; cancelled class; future-record attempt; multiple same-day sessions; recurrence changes; missing term end.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP04-SC-001:** All arithmetic and marking identity fixtures pass with independent expected values. At least 9/10 representative testers can identify their current risk and next required action within one minute. Full and Overview counts/advice agree after every accepted change.

**MP04-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP04-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Approve marking/history/threshold editor layouts and incomplete-history disclosure. Do not promise end-of-term feasibility unless separately specified.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No auto-attendance on opening a screen, institutional attendance certification, excused weighting, opening balances, semester optimizer, or grade dependency.

## Traceability and exit evidence

M09, M08 requirement/attendance action, M13 default attendance, M01 risk alert; MOB-016; MOB-AC-08; product Phase 3.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
