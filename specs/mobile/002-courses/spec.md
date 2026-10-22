# Phase 2: Academic periods and course management

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP02  
**Depends on:** Phase 1 identity, shell, preferences, and shared components.  
**Primary screens:** M07, M08

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Create and select academic periods, manage owned course instances, inspect course details, and provide correct setup/context for later timetable, attendance, and grading features.

**Canonical image sources:** [download (4).png](<../images/download%20%284%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP02-US-001 — Add courses without completing grading (P1)

A student saves a course in a period using only the information they know.

**Independent test:** Create a name-only course and confirm planning remains possible while missing credits/rules stay visibly unknown.

### MP02-US-002 — Review my semester (P1)

A student selects Fall 2026 and sees each course, its code/credits/location/schedule, and accurate totals.

**Independent test:** Load the three-course fixture, then change period and verify cards and credit totals.

### MP02-US-003 — Open the right academic detail (P2)

A student opens a course and follows Attendance or Plan my grade with that course preselected.

**Independent test:** Open two courses with the same name and verify the stable instance, selected period, and return path.

## Detailed screen and visual requirements

### M07 — My courses

**Reference:** Image 3 left.

**V:** Brand header with SA, My courses title, dark + Add button. Full-width Fall 2026 period selector. Three large outlined course cards with colored left stripes and right chevrons:

| Course | Code | Credits/location | Schedule | Stripe |
|---|---|---|---|---|
| Calculus II | MATH201 | 3 credits · Room B-204 | Tue & Thu · 10:00–11:30 | Mint |
| Database Systems | CS301 | 4 credits · Room C-101 | Tue & Fri · 13:00–14:30 | Lavender |
| Physics | PHY101 | 2 credits · Lab A-03 | Mon & Wed · 09:00–10:30 | Amber |

Each metadata line has a cap/calendar icon. Footer “3 courses · 9 credits”. More tab selected.

**B:** Period selection scopes courses and totals. Each card opens the specific course; Add opens an unpictured course editor. Name is required; code/color/credits are optional under Phase 2, with missing credits blocking complete GPA rather than being guessed. Sum known credits only and label incomplete totals. Courses may have multiple schedule slots; do not fabricate a single weekday/time if they differ. Archive behavior preserves academic records.

**D:** Multi-slot cards show a compact schedule summary and detail disclosure. Course code is secondary metadata, not global identity. Empty selected period offers Add course. Course editor layout is O and must cover period, name, optional code/credits/color, requirement, grading version, and schedule setup without making grading mandatory for planning.

### M08 — Course details

**Reference:** Image 3 right.

**V:** Navigation row: back chevron, Course details, Edit at right. Large serif Calculus II with mint MATH201 badge. Two side-by-side metadata cards: cap / **3** / Credits; pin / **B-204** / Room. Full-width Class schedule card with calendar and “Tue & Thu · 10:00–11:30”. Attendance requirement card: circular chart icon, **75%**, right Edit. Grading breakdown card: Quizzes 20%, Midterm 20%, Final exam 60%, separated rows and bold Total weight 100%. University grading card: chart icon, My university scale, helper “Uses your saved fixed grade ranges.”, chevron. Bottom outlined group: View attendance; Plan my grade; each with icon and chevron. No tab bar.

**B:** Top Edit changes course metadata; requirement Edit changes only this course. University grading opens that course’s saved version context. View attendance and Plan my grade open M09/M10 with the course and period preselected. Weights are actual saved assessment weights; if missing/incomplete, show the missing/excess total and setup rather than a false 100%. Credit/location cards show unknown values honestly. No schedule value is inferred from the course name.

**D:** Metadata cards stack for enlarged text. Multiple session rooms/schedules get explicit separate rows rather than a misleading single room. Saving a requirement refreshes attendance advice and Overview; editing the global default does not overwrite this saved override.

## Functional requirements

- **MP02-FR-001:** Render M07 with aligned brand header, large serif title, dark Add action, full-width period picker, outlined color-striped course cards, metadata icons, summary totals, and More selected.
- **MP02-FR-002:** Render M08 as a full-screen detail with back/title/Edit row, serif course name, mint code badge, credit/room cards, schedule, requirement, weight summary, grading reference, and attendance/planner actions.
- **MP02-FR-003:** Periods carry a name and optional explicit start/end dates; validate ordered boundaries when supplied. No unknown term end may become a fabricated remaining-class count.
- **MP02-FR-004:** Course name is required; code, credits, and color may be absent. Use a neutral visual fallback color and explicit missing metadata. The exact name/code length limits are a review decision; never silently truncate saved input.
- **MP02-FR-005:** Treat each course as an owned instance within a period. Identical names/codes and retakes must not merge academic records or grant shared access.
- **MP02-FR-006:** Credits, when supplied, must be finite and positive for GPA eligibility. Absent credits remain unknown and cannot be replaced by a default three credits.
- **MP02-FR-007:** Period selection updates course cards and totals together. The fixture totals three courses and nine known credits; when credits are missing, label the known subtotal and missing coverage.
- **MP02-FR-008:** Course cards summarize saved session data. Before sessions exist show schedule not added. Multiple schedules/rooms must retain distinct actual values rather than an invented shared slot.
- **MP02-FR-009:** Course detail distinguishes the per-course attendance requirement from the default for future courses. Requirement editing is activated with Phase 4 and cannot mass-update existing courses.
- **MP02-FR-010:** Grading breakdown displays actual assessment weights and total. Before Phase 5/setup, show a clear setup/missing state rather than the fixture's 20/20/60 or false total 100.
- **MP02-FR-011:** View attendance and Plan my grade carry stable course/period identity and activate only with their released phases; University grading shows the saved rule/version rather than an inferred university table.
- **MP02-FR-012:** Archive removes a course from active planning under the existing product policy while preserving linked history. Warn about affected active planning records; permanent destruction is governed by the account policy.

## Supporting surfaces and validation

The unpictured period/course editor must use persistent labels, selected period, required name, optional code/credits/color, and explicit save/cancel. Planning must not require weights or grading. Editing/archive confirms affected scope; selectors distinguish no periods from no courses in the selected period.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Owned academic period, course instance, optional credits/code/color, per-course requirement, saved grading-version reference, linked recurring sessions and historical records.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP02-AC-001 | Empty period | Student saves Calculus II without credits or grading | One owned course appears; GPA remains unavailable without fabricated fields. |
| MP02-AC-002 | Three fixture courses | Fall 2026 is selected | Calculus 3, Database 4, Physics 2 show three courses/nine credits and their exact reference metadata. |
| MP02-AC-003 | One course lacks credits | Summary is shown | Known credits are labelled as partial and the missing course is identified. |
| MP02-AC-004 | Two courses share a name | One detail row is opened | Only the selected stable instance's period, sessions, attendance, and grading context appear. |
| MP02-AC-005 | Course has two different session rooms | Details render | Both schedules/rooms are visible; no false single room is asserted. |
| MP02-AC-006 | Course with history | Archive succeeds | Active planning reflects archive while protected historical records remain associated. |

## Edge cases and shared states

Empty period; duplicate course names; absent code/color/credits; decimal credits; negative/nonfinite credits; long titles; multi-room sessions; no schedule; archived course deep link; save conflict; deleted target; account switch during load.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP02-SC-001:** Fixture cards show all supplied metadata and exact totals; every course link resolves the correct owned instance. Name-only setup succeeds without academic-rule setup. Missing inputs and failed saves never become fabricated course values.

**MP02-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP02-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Define editor layouts and course input limits. Confirm archive disclosure and dependent recurrence behavior before enabling archive.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No course catalog authority, institutional sync, automated timetable import, public course records, mandatory grade setup, or automatic retake replacement.

## Traceability and exit evidence

M07/M08; MOB-019–022; MOB-AC-03/07/14/15/18; product Phase 2, with Phase 3/4 academic actions staged.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
