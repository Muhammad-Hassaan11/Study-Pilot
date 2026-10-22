# Phase 3: Timetable, deadlines, and daily Overview

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP03  
**Depends on:** Phases 1–2 for identity, periods, courses, shell, and study timezone. Attendance/room cards activate only after Phases 4/6–7.  
**Primary screens:** M01, M03, M04, M05, M06

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Deliver an independently useful daily planner: recurring classes, dated occurrences, Day/Week views, personal deadlines and completion, and canonical Overview summaries.

**Canonical image sources:** [download (2).png](<../images/download%20%282%29.png>), [download.png](<../images/download.png>), [download (3).png](<../images/download%20%283%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP03-US-001 — Know where to go next (P1)

A student saves a repeating class and sees its exact next occurrence and countdown.

**Independent test:** With the frozen clock, save Tuesday/Thursday 10:00–11:30 and verify next class in 25 minutes, room, and timeline.

### MP03-US-002 — Finish work without losing overdue items (P1)

A student creates deadlines, filters pending work, completes it, and reopens it.

**Independent test:** Use past, due-now, future, and Done records; retry a failed completion and verify exactly one transition.

### MP03-US-003 — See one reliable day summary (P1)

A student opens Overview and sees urgent work and today's classes without unrelated modules blocking them.

**Independent test:** Make one optional module unavailable and verify the planner remains usable with accurate counters.

## Detailed screen and visual requirements

### M01 — Overview

**Reference:** Image 5 left, `download (2).png`.

**V — composition, top to bottom:**

1. Brand header with SA avatar; native status area above.
2. Uppercase widely tracked date: “TUESDAY, 6 OCTOBER 2026”. Large two-line serif hero “Your day, / in focus.” and secondary greeting “Good morning, Sara.”
3. Dark next-class card. Top-left tracked “NEXT CLASS”; top-right mint “In 25 min” pill. Main title Calculus II. Clock with “10:00 – 11:30”, pin with “Room B-204”. Thin divider, outlined MATH201 code pill, and round mint right-arrow action at bottom-right. Fine curves on right side of banner.
4. Two equal metric columns separated by a thin vertical rule: large **2** / “Classes today” and **3** / “Deadlines this week”.
5. “Upcoming deadlines” with “View all ↗” aligned right. Two outlined rows with compact date tiles **07 / OCT** and **08 / OCT**; title and course in center; time right. Database schema / Database Systems / 17:00 / orange Tomorrow. Calculus quiz / Calculus II / 10:00.
6. Pale orange attendance alert: warning triangle, vertical divider, “Keep an eye on attendance”, “Databases · 77.8% · minimum 75%”, trailing arrow.
7. “Together, on track” with “Open room ↗”. Mint Campus Sustainability preview: member initials SA/AK/MC/OH, “3 of 6 tasks done”, horizontal half-filled progress, “50%”, divider, calendar icon and “Practice · Thu, 18:00”.
8. Bottom tabs with Overview selected.

**B — interactions/data:** Next class opens its dated occurrence/timetable context; show in-progress state during class, then next future class within the defined seven-day window. Refresh minute-sensitive text while visible and on resume. Today’s class counter counts actual noncancelled occurrences. Deadline rows and View all open the canonical personal deadline views; completion updates summaries after save. Room preview uses saved task counts and saved structured reminders only. Avatar opens profile/account context (D). No card may synthesize attendance, grades, members, or tasks.

**D — urgency adaptation:** The picture is an illustrative compact state. If overdue personal work exists, insert its labelled section ahead of upcoming deadlines, following Phase 2; do not hide overdue work to reproduce the illustration. Adopt “Deadlines this week” as the current Monday–Sunday week in the study timezone, and make its tap apply the same range to the list. This is distinct from the separately specified rolling “Due in 7 days” metric; never use that rolling filter under the week label. Show an honest empty next-class card with Add class when no occurrence is available.

### M03 — Timetable

**Reference:** Image 7 left.

**V:** Brand header, Timetable title, mint “+ Add class” action on the same row. Centered serif October 2026 with previous/next arrows. Seven-day strip Mon 5 through Sun 11; Tue 6 selected with a dark navy rounded tile and pale text. Day/Week segmented switch, Day selected. Heading “Tuesday, 6 October · 2 classes”. Vertical timeline with times on left, light spine and circular hour nodes, horizontal rules. A stronger 09:35 line and filled node indicates now. Mint Calculus II block at 10:00–11:30, MATH201 · Room B-204. Blue-gray Database Systems block at 13:00–14:30, CS301 · Room C-101. Both have darker left color stripes. Footer information icon and “Class times use your study timezone.” Timetable tab selected.

**B:** Select day to load its occurrences; tap class to inspect/edit the actual occurrence or recurrence explicitly. Show conflicts without obscuring either occurrence. Today’s current-time line only appears on the actual current study date and updates on resume. Empty day shows No classes and Add class. Cancelled occurrences are visibly labelled or excluded under an explicit filter; never count them as held classes.

**D:** Previous/next move the selected week by seven days, preserving weekday. Month heading follows selected date; cross-month strips display sufficient month context. Class position and height use real start/end times with consistent time geometry. The image compresses time visually; implementation must show 90-minute blocks as 90 minutes. Week mode uses a seven-day agenda grouped by day as the initial narrow-screen design, sharing date selection and occurrence actions. A separate grid design is O, not established by this image.

### M04 — Add class

**Reference:** Image 7 right.

**V:** Top back arrow, serif “Add class”, right Cancel. Permanent labels and controls: Course dropdown Calculus II; Room text B-204; Repeat on seven weekday chips with Tue and Thu selected mint, other days pale gray; two-column Start time 10:00 / End time 11:30; Semester dropdown Fall 2026; helper “Repeats on Tuesdays and Thursdays.”; Study timezone dropdown Asia/Karachi. Full-width bottom “Save class” dark button. No bottom tabs.

**B:** Require an owned course, period, at least one weekday, valid local start/end, and IANA timezone. End must be after start; initial scope rejects overnight slots with guidance to split them. Room may be unset and then displays a truthful missing-room label. Detect overlapping sessions and surface the conflict before intentional save. Save once, return to timetable, select a relevant date, and refresh Overview. Editing a recurrence preserves attendance and historical occurrence identity. Period boundaries, if specified, bound recurrence; unknown end does not imply a known count of future classes.

**D:** Course defaults period/room only from saved data; preselecting values must not create a course. Course/period selectors expose setup when none exist. Weekday chips are multiselect, not mutually exclusive. Start/end columns stack at large text size. Cancel and Back share dirty-form protection. Save failure keeps every selected value and retries the same logical create.

### M05 — Deadlines list

**Reference:** Image 4 left.

**V:** Brand header, large Deadlines title, mint + Add button. Pending/Done switch with Pending selected. Filters All (selected mint), Assignments, Quizzes, Exams, Projects. Overdue section with orange warning symbol/title. Warm outlined overdue row: empty red circle; Physics lab report; Physics; “Due yesterday · 17:00” red; peach “Lab report” badge; right chevron. Upcoming heading with clock. Database schema / Database Systems / “Tomorrow · 17:00” / mint Assignment badge. Calculus quiz / Calculus II / “Thu, 8 Oct · 10:00” / blue Quiz badge. Bottom help: information icon, “Tap the circle when you finish.” Deadlines tab selected.

**B:** Completion circle is an independent labelled action; tapping the row opens detail/editor. Successful completion moves one item to Done and updates all counters. Done supports reopening/Undo. Pending overdue sorts oldest due first; upcoming earliest first; stable identity breaks ties. Overdue is due instant < now; equality is Due now. No due date silently completes work or records marks. Filters apply to the selected Pending/Done list and all visible section counts. Distinguish no matching results from no saved deadlines.

**D:** Filter chips scroll horizontally within their own strip on narrow screens; main content does not overflow. “Lab report” is a display subtype of Assignment, not a fifth required top-level type; it remains visible under Assignments. Add a compact exact-date accessible description to relative times. Done rows use a checked circle and retain course/type/due context without overdue warning styling.

### M06 — Add deadline

**Reference:** Image 4 right.

**V:** Back arrow, serif Add deadline, SA avatar. Fields in order: Title “Database schema”; Course Database Systems; Type Assignment; Date “7 Oct 2026” with calendar; Time “17:00” with clock; timezone helper “Asia/Karachi (GMT+5)”. Reminder heading with right Edit and checked mint chips “1 day before” and “3 hours before”. Notes (optional) multiline: “Review the relationships before submission.” Bottom dark “Save deadline”. No tabs.

**B:** Require trimmed nonempty title, owned course, supported type, valid date/time and timezone. Optional notes remain plain text. Past due times are allowed after a visible warning. Date-only selection exposes editable 23:59. Reject nonexistent local times and resolve ambiguous times explicitly. Persist an absolute due instant with timezone context; changing display timezone preserves that instant. Reminder offsets must be positive, distinct, and tied to the saved deadline revision. Changing/cancelling/completing the deadline invalidates obsolete scheduled reminders. A reminder offset already in the past does not claim future delivery or replay a false alert.

**D:** Edit opens reminder timing selection; checked chips expose their selected state accessibly. Until device/browser delivery is actually implemented and verified, communicate the supported in-app behavior rather than promising closed-app notifications. Save returns to Pending and places the item in the correct sorted group. Title/notes length limits are O; do not silently truncate input. On short screens keyboard avoidance keeps the edited field and Save reachable.

## Functional requirements

- **MP03-FR-001:** Render M03's date navigation, selected-day strip, Day/Week switch, chronological timeline, class stripes, current-time indicator, information helper, and Timetable tab. Position/height use consistent real-time geometry.
- **MP03-FR-002:** Provide weekly recurrence with owned course/period, one or more weekdays, local start/end, IANA timezone, and optional room. End must follow start; initial scope rejects overnight intervals with split-session guidance.
- **MP03-FR-003:** Create stable dated occurrence identities, including two sessions of the same course on one date. Changing future recurrence must not rewrite historical occurrence/attendance identity.
- **MP03-FR-004:** Flag overlapping sessions and expose both. Editing/cancelling one occurrence versus future recurrence is an explicit scope choice; never infer a cancellation from a missing record.
- **MP03-FR-005:** Day selection updates its heading and occurrences; week navigation moves seven days with month-boundary context. Initial narrow-screen Week design is an agenda grouped by day. Current-time line appears only for the actual current study date.
- **MP03-FR-006:** Next class is current when start<=now<end, otherwise earliest noncancelled future occurrence within seven calendar days. Show no-class setup state when none exists; use saved room or an honest missing-room label.
- **MP03-FR-007:** Render M05 Pending/Done, type chips, overdue/upcoming groups, badge/circle/chevron roles, and independent completion control. Lab report is an Assignment subtype, not an unexplained fifth type.
- **MP03-FR-008:** Deadline creation/editing requires trimmed title, owned course, supported type, exact date/time/timezone; notes are optional. Past dates show warning but are permitted. Date-only selection exposes editable 23:59.
- **MP03-FR-009:** Store due instants with timezone context; reject nonexistent local times and require explicit ambiguity resolution. Display-timezone changes preserve an existing deadline instant, while recurrence retains its saved local timezone.
- **MP03-FR-010:** Overdue is pending and due<now; due=now is Due now. Sort overdue oldest first and upcoming earliest first. Done/reopen updates one canonical record and never creates scores or changes a room task.
- **MP03-FR-011:** Reminder chips in M06 edit positive distinct offsets and save event-revision context. No past offset is falsely advertised as a future alert; actual delivery is completed in Phase 8.
- **MP03-FR-012:** Overview uses canonical data and urgency: overdue before upcoming; next class; counts and matching drilldown; attendance/rooms only when released and authorized. Current-week metric uses Monday–Sunday study timezone, distinct from rolling seven days.
- **MP03-FR-013:** Refresh time-sensitive labels at least every minute while visible, on focus/resume and study midnight. Relative labels expose exact date/time accessibly. Freeze sample clock only in labelled demo/test mode.
- **MP03-FR-014:** Mutation retry retains draft and identity, preventing duplicate class/deadline creation or completion. Independent section loading/failure leaves successful Overview modules usable.

## Supporting surfaces and validation

Occurrence detail must expose date/time/timezone/room and recurrence-versus-single edit scope. Deadline detail/edit reuses M06 and offers complete/reopen. Reminder timing selector shows checked offsets and delivery limitations. No backend/API shape is prescribed by these frontend outcomes.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Recurring session, dated occurrence, cancellation/reschedule revision, personal deadline with type/subtype and completion, reminder offsets, derived Overview counters, period/course references.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP03-AC-001 | Frozen 6 Oct 2026 09:35 Asia/Karachi | Overview opens | Calculus begins in 25 minutes; timetable Tue 6 is selected; 7 Oct deadline is Tomorrow. |
| MP03-AC-002 | Two overlapping sessions | Timetable renders | Both remain accessible with visible conflict, not one silently hidden. |
| MP03-AC-003 | Recurring session with past attendance | Future timing is changed | Historical occurrences/records retain identity; only the deliberate future scope changes. |
| MP03-AC-004 | Pending due instant exactly equals now | List refreshes | Due now appears; item becomes overdue only when now advances beyond due. |
| MP03-AC-005 | Completion save fails | Student retries | Draft/prior saved state remains accurate; one canonical transition updates list/counters once. |
| MP03-AC-006 | One overdue and two upcoming sample items | Overview opens | Current-week count is three; overdue is exposed even though the original compact illustration shows two upcoming rows. |
| MP03-AC-007 | No room data or room service failure | Overview loads | Classes/deadlines remain usable; no invented room preview or global blank screen. |

## Edge cases and shared states

No courses; no classes within seven days; same-course same-day duplicates; overnight rejection; daylight-saving gap/overlap; period boundaries; cross-month week; due-now; cancelled occurrence; long title; failed save; offline draft; different event and display timezones.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP03-SC-001:** An empty-account tester can save one course/class/deadline and identify the next class within five minutes; target at least 9/10 representative testers. All date-boundary, retry, counter/list, and recurrence-history fixtures pass. Overview usability target is three seconds under a recorded native device/network profile.

**MP03-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP03-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Define exact title/notes limits, occurrence editor layout, and narrow Week agenda review. Delivery wording must reflect actual supported channels before enabled reminder promises.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No LMS/calendar sync, photo extraction, automatic public holidays, overnight session support, personal study-session planning, automatic attendance or academic scoring.

## Traceability and exit evidence

M01/M03–M06; MOB-014/015/019–022; MOB-AC-03–07/14/15/18/20; product Phase 2.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
