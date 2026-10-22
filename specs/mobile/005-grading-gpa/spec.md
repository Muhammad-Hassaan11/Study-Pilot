# Phase 5: University grading, assessment marks, and GPA planning

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP05  
**Depends on:** Phases 1–2 are the academic prerequisite; Phase 3 supplies linked planner context. Attendance is not a mathematical dependency.  
**Primary screens:** M10, M14

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Configure versioned fixed grade rules, record weighted marks, choose independent course/semester goals, and explain attainable requirements without confusing targets with actual results.

**Canonical image sources:** [download (5).png](<../images/download%20%285%29.png>), [download (6).png](<../images/download%20%286%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP05-US-001 — Save my university's actual fixed scale (P1)

A student reviews example bands, enters their own boundaries/points/rounding, and saves a validated version.

**Independent test:** Try gaps/overlaps and decimal boundaries before saving valid rules; verify historical results keep their version.

### MP05-US-002 — Find the minimum I need (P1)

A student enters known marks and a target to see remaining weighted work and an actionable minimum.

**Independent test:** Use quiz/midterm/final fixtures and check 73.34% aggregate and 74/100 whole-mark final.

### MP05-US-003 — Understand semester GPA coverage (P1)

A student sets a goal and sees an independently computed credit-weighted completed/partial result.

**Independent test:** Compare a 3.50 goal with complete and missing-credit course sets; verify no automatic course-target allocation.

## Detailed screen and visual requirements

### M10 — Academic progress: GPA planner

**Reference:** Image 2 right.

**V:** Same header, period picker, title, and segmented switch; GPA planner selected. Semester target card: “Semester target”, bold “3.50 / 4.00”, right Edit. Planner panel:

1. Course dropdown Calculus II.
2. Grading row My university scale with Edit grades.
3. “Target grade for this course” dropdown “A− · 80% · 3.67 points”.
4. Two columns divided vertically: Earned **36 / 40**, Remaining **60 points**.
5. Mint target banner with target icon: “Need **73.34%**” and “on remaining work to reach 80%”.
6. Pale blue calculator strip “Final exam: at least 74 / 100”, helper “When marks are whole numbers”.
7. Separate Course score breakdown (out of 100) panel: 2×2 tiles **36 Earned**, **44 Needed**, **16 Extra possible**, **4 Already lost**; helper “Highest possible course score: 96%”.
8. Full-width Edit assessment marks, Overview tab selected.

**B:** All numbers derive from the selected course’s scores, weights, target, and rule version. Semester target is a goal, not a computed actual GPA or automatic course target. Course switch updates the entire panel atomically. Edit grades opens M14; Edit assessment marks opens an unpictured assessment editor. Target dropdown displays the saved grade’s lower required boundary and points. Percentage-only targets work without GPA rules. “36 / 40” means earned contribution out of already assessed weight, not 36% raw marks on every assessment.

**D:** Add a nearby clarification “Weighted course points” to avoid confusing percentage-point weight with grade points. Preserve the exact sufficient upward-rounded minimum. Only show an individual final-exam minimum when it is the sole remaining assessment and its increment is known. Multiple outstanding assessments receive a weighted aggregate requirement. Missing weights/rules, impossible targets, already-secured targets, and finished courses replace the green requirement with their correct explanatory state (§7).

### M14 — University grading

**Reference:** Image 1 right.

**V:** Full-screen editor, back arrow, large University grading title, “Enter your university’s fixed marks ranges.” Named fields in outlined group: System name / My university scale; Maximum GPA / 4.00. Editable table with pale header Marks (%) / Grade / Points and per-row ellipsis:

| Marks (%) | Grade | Points |
|---|---|---|
| 85–100 | A | 4.00 |
| 80–<85 | A− | 3.67 |
| 75–<80 | B+ | 3.33 |
| 70–<75 | B | 3.00 |
| 65–<70 | C+ | 2.50 |
| 60–<65 | C | 2.00 |
| 50–<60 | D | 1.00 |
| 0–<50 | F | 0.00 |

Under table: “Example values · replace with your university’s rules”, green “+ Add grade”. Final outlined group: Rounding dropdown “No rounding before grading”; mint validation strip with check “All marks from 0–100 are covered”. Dark Save grading system button. No bottom tabs or account header.

**B:** Example rows remain a labelled draft until explicitly reviewed/saved; new accounts do not inherit a fictional university table. Require a nonempty system name, positive finite scale maximum, unique nonempty grade labels, finite boundaries/points, full nonoverlapping coverage of 0–100, and nondecreasing points with increasing marks. Points must be within scale. All bands are lower-inclusive/upper-exclusive except the top includes 100. Draft changes do not affect saved results. Save creates a version, previews affected active courses, and preserves historical versions unless deliberately remapped. Percentage-only planning is separately supported and must not fake grade points.

**D:** Add grade inserts an editable draft row; row overflow offers explicit edit/remove actions. Range editing uses structured lower/upper values, not parsing arbitrary free text as the source of truth. Removing a row can invalidate coverage; retain the draft, show gaps/overlaps with boundaries, and block save. Coverage success alone is not enough: points, uniqueness, scale, and mapping validation must also pass. Rounding defaults to none; offer alternatives only when their forward mapping and inverse target rules are implemented and tested. At narrow widths use stacked accessible row editors or a labelled table scroll; Save remains reachable. Warn when active targets reference a removed grade.

## Weighted marks, mapping, and GPA fixtures

**MOB-017 B:** Each scored assessment contributes `(score/maximum)*weight` to the course’s 100 weighted points. Require positive maxima/weights, explicit ungraded versus scored-zero state, and valid total weight exactly 100 at supported precision before definitive advice.

Fixture: Quizzes 18/20 at 20% → 18 contribution; Midterm 45/50 at 20% → 18; Final exam ungraded at 60% → 60 remaining. Thus earned `E=36`, assessed weight `C=40`, remaining `W=60`, lost `L=C−E=4`, maximum `E+W=96`.

For target `G=80`, needed contribution `G−E=44`; required average `100*44/60=73.333…%`. A sufficient two-decimal minimum rounds upward to **73.34%**. With a sole whole-number-mark final /100, ceil gives **74/100**, producing `36+0.74*60=80.4`; 73/100 produces 79.8 and fails. Breakdown tiles 36+44+16+4 total 100; Extra possible is remaining capacity beyond the target, not extra earned credit.

When `E>=G`, show target secured under the configured simple weighting rules. When `G>E+W`, show unreachable and the shortfall; target 97 is unreachable by one course point. With `W=0`, display final result rather than dividing. With no scored work, show no marks recorded; ungraded work is not an F. With incomplete weights/rules or unsupported hurdles/bonuses, suppress definitive claims and state the missing input.

### Grade mapping and GPA

**MOB-018 B:** With no mapping rounding, 79.95 maps to B+, 80 to A−, 84.5 to A−, 85 to A, and 100 to A in M14’s example. Decimal results must never fall into a gap created by treating “80–85” as integer-only. Display formatting does not change eligibility. Rounding policy is applied only when explicitly configured and saved; inverse grade targets honor that policy, while an explicit raw percentage target retains its raw meaning.

GPA is `sum(points*credits)/sum(credits)` across compatible saved results with valid positive credits. For points/credits 4/3, 3/4, 3.67/2: `31.34/9=3.482222…`, displayed 3.48. Missing scores/credits/scales show coverage and exclusion reasons; no invented credits, zeros, or final semester GPA. A goal of 3.50 does not prove any individual course target or achieved GPA. Raw 3.496 displayed as 3.50 does not meet a raw 3.50 goal without a governing institutional rounding rule.

## Functional requirements

- **MP05-FR-001:** Render M14's name/maximum fields, three-column editable bands and row menus, sample disclaimer, Add grade, rounding picker, coverage status, and Save. Top includes 100; all lower bounds are inclusive.
- **MP05-FR-002:** Render M10's target card, course selector, named grading/edit action, target dropdown, Earned/Remaining, target banner, whole-mark strip, four breakdown tiles, maximum score, and marks-edit action with Overview selected.
- **MP05-FR-003:** Example bands are explicitly labelled unsaved examples, not authoritative defaults or saved user records. University profile text and maximum GPA alone cannot infer a mapping.
- **MP05-FR-004:** Require nonempty system name, positive finite maximum, unique nonempty labels, valid finite boundaries, complete single coverage 0–100, in-scale points nondecreasing with marks. Show field-specific gaps/overlaps and keep invalid edits as drafts.
- **MP05-FR-005:** Save grade rules as versions; preview affected active courses, retain original scores and historical result bindings, and require deliberate historical remapping. Removed grade targets must be reviewed rather than silently reassigned.
- **MP05-FR-006:** Default to no mapping rounding. Alternative policies require tested forward mapping and target inversion; display rounding never changes academic eligibility. Raw percentage targets retain raw meaning.
- **MP05-FR-007:** Assessment editor stores title/type, positive maximum/weight, scored versus ungraded state, and score blank or finite 0..maximum. Explicit zero is scored and cannot be substituted for an ungraded blank.
- **MP05-FR-008:** Complete weights must equal 100 exactly at supported precision. Missing/excess weights or declared unsupported grading hurdles suppress definitive advice while retaining available inputs.
- **MP05-FR-009:** Compute earned contribution, assessed weight, remaining weight, already-lost capacity, and attainable range exactly as the arithmetic contract. Clarify that weighted course points differ from GPA grade points.
- **MP05-FR-010:** Course targets may be a saved grade or raw percentage; semester goal is independent and within its scale. Never derive course targets or an achieved GPA from the 3.50 goal.
- **MP05-FR-011:** Required remaining average rounds upward for a sufficient displayed minimum. Individual assessment minimum appears only when the sole remaining assessment and allowed mark increment are known; otherwise show aggregate weighted condition.
- **MP05-FR-012:** Provide distinct target-secured, unreachable, no-scored-work, no-remaining-work, missing-rule, incomplete-weight, unsupported-policy, and removed-target states; no division by zero, negative chart segments, or invented F.
- **MP05-FR-013:** Final mapping shows raw/mapped result, grade/points, and rule version. Credit-weighted semester result includes only compatible valid entries and exposes excluded courses/credits; label final only when intended coverage is complete.
- **MP05-FR-014:** Percentage-only planning remains available without grade points; GPA remains unavailable. Save corrections update course breakdown, planner, and released Overview consistently.

## Supporting surfaces and validation

Unpictured assessment editor uses labelled title/type/maximum/weight/score fields, explicit ungraded toggle, total-weight status, and allowed-score increment. Semester goal editor identifies scale and goal semantics. Historical remap preview identifies affected results before deliberate confirmation.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Grade-system version, scale/bands/rounding, weighted assessment and score increment, raw/grade course target, separate semester goal, version-bound final result, coverage-labelled GPA.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP05-AC-001 | Quiz 18/20 at 20%, midterm 45/50 at 20%, ungraded final 60% | Target 80 is selected | E=36,C=40,W=60,L=4; required 73.34%; whole-mark final at least 74/100; maximum 96%. |
| MP05-AC-002 | Same marks | Breakdown renders | Earned 36, Needed 44, Extra possible 16, Already lost 4; total 100. |
| MP05-AC-003 | No-rounding sample bands | Map 79.95, 80, 84.5, 85, 100 | B+, A−, A−, A, A respectively; no decimal gaps. |
| MP05-AC-004 | Rule draft has overlap/gap or duplicate grade | Save is attempted | Specific validation appears and last valid saved rules/results remain unchanged. |
| MP05-AC-005 | Same marks, target 97 | Plan is calculated | Unreachable by one weighted point; no false sufficient minimum. |
| MP05-AC-006 | Points/credits 4/3, 3/4, 3.67/2 | GPA is calculated | 31.34/9=3.482222… displays 3.48 with actual coverage. |
| MP05-AC-007 | Raw GPA 3.496, goal 3.50 | Display rounds to 3.50 | Goal is not declared met without an explicit governing rounding rule. |
| MP05-AC-008 | One score blank and another zero | Results render | Blank is ungraded; zero contributes a scored loss; neither is silently converted. |

## Edge cases and shared states

No rules; 0/100 grade boundary; nonfinite scores; duplicate labels; gaps/overlaps; maximum/weight zero; total 99.99/100.01; removed target grade; multiple remaining assessments; whole/decimal score increments; E>=G; W=0; target above maximum; missing credits; incompatible scales; stale edits.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP05-SC-001:** Every numeric and mapping fixture passes independently, including sufficient upward minima and chart totals. At least 9/10 testers can identify remaining work and final-versus-partial GPA within one minute. Rule edits never silently rewrite historical results.

**MP05-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP05-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Review grade/marks/goal editor layouts, supported precision and score increments, rounding policy allowlist, and version/remap disclosure.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No institutional rule inference, scale conversion by arithmetic, cumulative-degree GPA, repeat-course replacement, bonus/category/hurdle policies, scenario optimization, or automatic marking from deadlines/tasks.

## Traceability and exit evidence

M10/M14, M08 grading breakdown/actions, M13 scale/goal, M01 future academic summary; MOB-017/018; MOB-AC-09/10/11; product Phase 4.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
