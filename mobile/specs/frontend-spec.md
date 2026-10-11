# StudyPilot mobile frontend specification

**Created:** 2026-10-07  
**Status:** Detailed draft for implementation review; no application code changed.  
**Platform:** Existing `mobile/` Expo application, iOS and Android; web-specific controls are identified separately.  
**Evidence:** Seven supplied images containing fourteen screens; see [canonical reference mapping](images/README.md).

**Phased delivery:** Read the [mobile phased product specification](spec.md) for eight detailed phase specifications and their checklists. This document remains the shared visual, fixture, and behavior contract; phase files retain the applicable screen details and add independently testable delivery scope.

## 1. Scope, evidence, and precedence

This specification defines the main mobile frontend with particular attention to content hierarchy, styling, navigation, data meaning, and interaction outcomes. It covers Overview, workspace menu, timetable, class creation, deadlines, courses, attendance, GPA planning, project room board/chat, settings, and university grading.

Requirement prefixes identify their source:

- **V**: directly visible in the supplied images. Required visual/content baseline for the corresponding populated fixture.
- **B**: behavior inherited from the existing product/phase specifications. A screenshot does not establish persistence, authorization, or arithmetic correctness.
- **D**: adopted mobile design default where the reference has no complete answer. Reviewable defaults, not additional features claimed by the images.
- **O**: unresolved or unpictured design requiring definition before its affected screen can be called visually complete.

Within each numbered screen, its V/B/D statements are addressable by screen ID and subsection, for example `M06-B`. Shared requirements use `MOB-*` IDs. Explicit current user instructions govern scope; existing product rules govern data correctness. Where an illustration conflicts with those rules, preserve the visual intent and apply the correct data rule, recording the difference in §12.

Related contracts: [Foundation](../../specs/001-foundation/spec.md), [Planner](../../specs/002-planner-overview/spec.md), [Attendance](../../specs/003-attendance/spec.md), [Grading](../../specs/004-grading-gpa/spec.md), [Rooms](../../specs/005-project-rooms/spec.md), [Notifications](../../specs/006-community-notifications/spec.md), and [common quality requirements](../../specs/spec.md).

Out of this image scope: forum, AI summaries, quizzes, Ask AI, imports, public rooms, institutional roles, payments, automatic academic submissions, and new integrations. Their absence from these designs does not remove separately specified web functionality.

## 2. Existing mobile project

At inspection, `mobile/package.json` declares Expo `~57.0.27`, React Native `0.86.3`, React `19.2.3`, and Expo Router `~57.0.25`. The only screens are a starter index and root Stack layout. Existing assets are starter assets, not approved StudyPilot branding. No StudyPilot UI, backend connectivity, Google linking, notification delivery, or production font setup is established by this scaffold.

**MOB-001 B:** Future implementation must follow `mobile/AGENTS.md`: use the existing Expo Router structure in `src/app/`, keep non-route components outside it, and consult matching Expo SDK documentation before touching framework APIs. This document specifies outcomes rather than selecting new dependencies or backend endpoints.

## 3. Shared visual system

### 3.1 Canvas, spacing, and geometry

**MOB-002 V:** Use a warm ivory surface, deep navy text, mint selection/success surfaces, fine blue-gray borders, and restrained accents. Screens have generous breathing room without heavy shadows. Main cards are rounded rectangles with thin outlines; filled areas stay pale except primary actions and the next-class/submission banners.

**MOB-003 D:** The following are initial implementation tokens estimated from the visible images, not sampled exact source values. Use density-independent units; the attached raster widths are presentation scale, not phone layout dimensions. Validate against the supplied images at a consistent viewport before freezing tokens.

| Token | Initial target | Usage |
|---|---|---|
| Canvas | `#FAFAF4` | Main warm background |
| Primary ink | `#071A30` | Headings, body emphasis, active icons |
| Deep teal/navy | `#103544` | Primary buttons, logo tile, hero banners |
| Secondary ink | `#50687F` | Course metadata, helper copy |
| Fine border | `#D5DFE1` | Inputs, cards, row separators |
| Pale mint | `#D9F4DF` | Selected tabs, chips, successful states |
| Strong mint | `#7BCDAC` | Progress fill and course stripe |
| Success ink | `#007D66` | Positive status text/icons |
| Warning surface/ink | `#FFF0DD` / `#F4770A` | Attendance caution and due-soon accent |
| Danger surface/ink | `#FDE8E6` / `#E92727` | Shortage, overdue, deletion |
| Blue/lavender surface | `#E8EEF2` / `#ECECFA` | Database class, GPA tiles |
| Spacing scale | 4, 8, 12, 16, 20, 24, 32 | Reusable spacing rhythm |
| Horizontal screen inset | 20, compact minimum 16 | Shared aligned content edges |
| Standard card radius | 12–16 | Cards, fields, panels |
| Chip/avatar radius | Full pill/circle | Tags and identities |
| Standard field/action height | 48–56 | Inputs and primary buttons |
| Standard border | 1 | Thin low-contrast outlines |

**MOB-004 V:** Fine mint orbital arcs and occasional small filled mint dots decorate top-right and sometimes lower corners. Hero banners contain subtler arcs. Decoration stays behind content, does not intercept touches, and must never obscure labels or reduce their contrast. Do not add the outer presentation canvas to the application.

**MOB-005 D:** Screen content scrolls vertically under a stable safe-area-aware shell. Bottom navigation occupies its own area; final content remains reachable above it. Full-screen editors use an inset bottom action and scroll if needed. Avoid hardcoded heights sized to the tall references. Validate 320, 390, and 430 logical-unit widths and short-height devices; large grading tables may use their own labelled horizontal scroll region.

### 3.2 Typography and icons

**MOB-006 V:** Brand and major page/course headings use a high-contrast editorial serif with thick/thin strokes. Body copy, controls, timestamps, numbers, and metadata predominantly use a clean sans serif. Do not render the entire application in a single default system typeface.

**MOB-007 D:** Exact font families are unknown from these rasters. Choose and verify licensed serif/sans assets during implementation. Starting typography: page title 34–40/38–44 bold serif; Overview hero 40–44/42–46; card/course title 22–26/26–30 serif; brand 26–30 serif; section heading 21–24 serif; body/control 15–17/21–24 sans; helper/tab label 12–14/16–19 sans. Scale these to content and accessibility rather than raster pixel counts. GPA emphasis uses bold sans numerals. Some buttons/segmented labels appear serif in individual sheets; use a consistent sans control default unless a specific reference requires the serif treatment.

**MOB-008 V:** Use coherent navy outline icons: graduation cap, home, calendar, document/clipboard, people, ellipsis, bell, clock, pin, target, chart, gear, monitor, moon, sun, trash, paperclip, send, plus, arrows, and chevrons. Main tab icons are approximately 24 logical units; decorative/summary icons may be larger. Selected Overview uses a filled house. Icons never replace necessary text labels.

### 3.3 Reusable components

**MOB-009 V/D:** Specify reusable visual components with these variants:

| Component | Required appearance and states |
|---|---|
| Brand header | Rounded dark cap-logo tile at left, StudyPilot serif wordmark, mint circular initials at right; optional bell before avatar |
| Avatar | Circular mint/blue/peach/neutral fill, centered navy initials; no photo required; person name available accessibly |
| Primary button | Full-width dark teal, rounded, pale mint label; leading plus when shown; pressed, disabled, saving, failed states |
| Secondary action | Mint fill or outlined surface; text plus icon where shown; use consistent treatment within a screen |
| Segmented control | Thin bordered rounded container, equal-width options, inset mint selected segment, dark labels |
| Filter chip | Bordered pill/rounded chip; mint fill for selected; maintain meaningful selected state |
| List card | Outline, internal padding, optional left stripe, metadata, right chevron; completion control separate from row navigation |
| Status strip | Pale success/warning/danger background, icon and descriptive text; reflow longer advice |
| Field | Persistent label above; outlined rounded input; selected value and trailing affordance; errors adjacent |
| Bottom tabs | Five equal destinations, outline icons above labels, mint rounded active background; safe-area inset |

**MOB-010 B:** Every essential touch target is at least 44×44 logical units, including small visible ellipses, back arrows, toggles, and completion circles. Supply screen-reader labels, selected/checked/disabled state, logical reading order, focus visibility, and accessible exact dates. Text contrast target is 4.5:1 for normal text, 3:1 for large text and meaningful graphical controls; verify actual colors. Support enlarged text, reduced motion, and light/dark/system themes. Dark-mode colors require a separate approved mapping; they are not shown in these images.

## 4. Navigation and screen inventory

**MOB-011 V:** Persistent tab order is **Overview · Timetable · Deadlines · Rooms · More**. Selected tab has a mint background and stronger icon/label. More uses a horizontal ellipsis as the consistent default; a few sheets show a hamburger, recorded in §12.

| Screen | Entry | Tab visible/active | Exit or primary destination |
|---|---|---|---|
| M01 Overview | Launch or Overview tab | Yes / Overview | Timetable occurrence, deadline, attendance, room |
| M02 Your workspace | More tab | Yes / More | Seven workspace destinations |
| M03 Timetable | Timetable tab/menu | Yes / Timetable | M04 or occurrence detail/edit |
| M04 Add class | M03 Add class | No | Save/cancel/back to timetable |
| M05 Deadlines | Deadlines tab/menu | Yes / Deadlines | M06 or deadline detail/edit |
| M06 Add deadline | M05 Add | No | Save/back to deadline list |
| M07 My courses | Workspace menu | Yes / More | Course editor or M08 |
| M08 Course details | Course row or course-linked route | No | Previous screen, edit, M09/M10/M14 |
| M09 Attendance | Academic progress/menu or attendance link | Yes / Overview | Mark attendance or M10 |
| M10 GPA planner | Academic progress/menu or course action | Yes / Overview | Marks editor, M14, M09 |
| M11 Room board | Rooms destination or Overview preview | Yes / Rooms | Room list, Library, Reminders, M12 |
| M12 Room chat | M11 Chat | No | Back to same room; Library/resource/task |
| M13 Settings | Workspace menu | Yes / More | Profile, grading, preference editors, account flows |
| M14 University grading | Settings, course details, planner | No | Save/back to invoking screen |

**MOB-012 D:** Academic progress belongs to the Overview tab stack, matching the illustrated active tab. My courses and Settings belong to More. Selecting a tab restores its existing root/stack consistently; back returns to the caller with prior filters, selected course/period, and scroll position where practical. A visible back action on Workspace returns to the previous destination or Overview when there is no prior destination. Android hardware Back mirrors visible Back. Unsaved editor changes get a discard/keep-editing choice; pristine forms exit directly.

**MOB-013 B:** All reference destinations resolve by stable identity rather than displayed title. Course-origin attendance/planner links carry that course and academic period. Room references carry room identity and recheck current membership. Unsupported destinations must not be exposed as working controls.

## 5. Screen-by-screen requirements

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

### M02 — Your workspace

**Reference:** Image 5 right.

**V:** Header includes left back chevron, logo/wordmark, SA avatar. Title “Your workspace”, subtitle “All your study tools in one place.” Seven tall rounded rows in order: Overview, Timetable, Deadlines, My courses, Academic progress, Project rooms, Settings. Each has a leading outline icon and trailing chevron. Overview has mint fill and a small dark dot before its chevron in the fixture. Below a divider: larger SA avatar, Sara Ahmed, “Student workspace”. More tab selected.

**D:** The row highlight/dot represents the most recently used workspace destination; fixture starts at Overview. The bottom tab still reflects the currently displayed More destination. Academic progress opens the last selected Attendance/GPA subtab, initially Attendance. Project rooms opens the room list rather than arbitrarily entering a room. Profile footer opens the same account surface as the avatar. Never infer administrative roles from “Student workspace”.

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

### M11 — Project room: Board

**Reference:** Image 6 left.

**V:** Brand header and SA avatar. Back row “Project rooms”, overflow ellipsis at right. Large Campus Sustainability title, Environmental Studies subtitle. Member avatars SA/AK/MC/OH and “4 members” pill. People icon with “Everyone can edit”; outlined “Copy invite link”. Dark calendar banner “Final submission · 9 Oct, 17:00”, mint “3 days left”. Progress panel: Progress, “3 of 6 tasks done”, half-filled mint bar, 50%. Internal navigation Board (mint selected), Library, Reminders, Chat. Status selector To do (2) selected / Doing (1) / Done (3). Two task cards:

- Empty checkbox, Write introduction, AK avatar, “Ali Khan · Tomorrow, 17:00”, right overflow.
- Empty checkbox, Prepare speaker notes, OH avatar, “Omar Hassan · 7 Oct, 17:00”, right overflow.

Dark full-width “+ Add task”. Upcoming reminder card: calendar, Upcoming reminder, Presentation practice, “Thu, 8 Oct · 18:00”, chevron. Rooms tab selected.

**B:** Membership gates every read/write/reference. All current members may edit shared work; owner and acting member are distinct. Room progress counts Done/nondeleted total regardless of selected status. Status selector counts match its lists. Checkbox completes one task; explicit controls support To do/Doing/Done and reopening. Task form requires title, due date/time, owner or Unassigned, and status. Copy invite copies only on user action and reports success/failure; never sends an invitation itself. Reminder preview comes from structured events. Unfinished tasks sort due ascending; Done sorts latest completion. Maximum ten current members under existing product rules.

**D:** Overflow opens named actions rather than an unlabeled destructive gesture. Room Activity access can be offered through overflow, satisfying the existing activity requirement without adding an unpictured fifth internal tab. Do not invent room delete/member removal powers while policy is unresolved. No tasks means “No tasks yet”, no fabricated 0/0 percentage. Reopening/deleting tasks updates all preview counts after successful mutation. Losing membership immediately removes private content and ends updates.

### M12 — Project room: Chat

**Reference:** Image 6 right.

**V:** Top back chevron, Campus Sustainability title, Room chat subtitle; folder/Library action and overflow right. No brand tile and no bottom tabs. Chronological messages have left member avatar and author/time row:

- MC / Maya Chen · 09:10: neutral pale bubble “The sources are in the Library.” Embedded white resource card with blue document icon, Research sources, Google Docs link, chevron. Mint outlined “Pin to Library” button with pin icon.
- SA / Sara Ahmed · 09:15: pale mint bubble “Let’s practise Thursday at 6.” Embedded white task card with empty checkbox, Build slides, “Sara Ahmed · Due 8 Oct”, chevron.
- AK / Ali Khan · 09:22: smaller neutral bubble “I’ll finish the introduction tomorrow.”

Composer fixed above safe area: paperclip, outlined pill placeholder “Message your group...”, circular mint send/paper-plane button. Empty space belongs to chat history, not fixed spacer heights.

**B:** Own messages are mint but remain in the illustrated left-aligned author layout. Render plain text and safe links. Blank/whitespace-only sends fail; proposed existing limit is 4,000 characters. Message states pending/sent/failed retain draft text and retry without duplication. References must be authorized and same-room; missing/deleted resources get an unavailable state. Pin creates one active Library note per source message, with original attribution, and never copies repeatedly on double tap. Pinning a message already referencing a Library resource must not duplicate that underlying resource. Task reference completion updates the canonical task and room counts. Casual chat about practice does not schedule a reminder.

**D:** Paperclip opens a resource/task attachment chooser within supported room capabilities, not unrestricted device attachment claims. Library header opens same room Library. Composer expands for multiline text without covering history or send; keyboard avoidance is required. Enter/newline behavior must be clear for external keyboards. Preserve older-history reading position; new messages offer a New messages jump instead of force-scrolling. No invented reactions, read receipts, typing state, or ordinary message edit/delete controls.

### M13 — Settings

**Reference:** Image 1 left.

**V:** Brand/SA header, Settings title. Profile row: larger SA avatar, Sara Ahmed, “University not added”, chevron. Sections:

- **Study preferences:** University grading system / “Custom · 4.0 scale”; Target semester GPA / 3.50; Default attendance / 75%; leading cap/chart/calendar icons and trailing chevrons.
- **Reminders:** In-app reminders toggle on (mint track, dark thumb); Browser notifications toggle off (gray track, white thumb); Reminder timing / “1 day + 3 hours”; bell/monitor/clock icons.
- **Appearance:** Light/Sun selected mint, Dark/Moon, System/Monitor segmented control.
- Guest account card: person icon, “Guest account”, “Sign in with Google to keep your data safe.”; outlined Sign in with Google button with colored Google mark.
- Red trash action “Delete account and personal data”. More tab selected.

**B:** Profile/target/default/timing rows open their editors. Default attendance changes newly created courses only; existing overrides persist. Target is finite within the saved GPA scale; missing grade rules require setup. Theme applies throughout the app, persists, and System follows OS appearance changes. Guest and Google accounts have equal released features; linking must preserve guest data and expose account conflicts without silent merge. Failed sign-in preserves local/account state. Deletion must show concrete affected data and shared-content treatment before final confirmation; implementation depends on the actual approved retention/deletion policy.

**D:** On native platforms replace Browser notifications with **Device notifications** and a relevant device icon. On web retain the reference label. State derives from real platform permission and app preference; requesting permission follows a deliberate enable action, and denied state explains how to change settings. In-app and device/browser channels remain independent. Never show delivery enabled merely because a local toggle changed. The guest safety sentence is screenshot copy; production copy must truthfully describe implemented sync/recovery rather than guarantee safety. No deletion endpoint or platform notification capability is implied by these designs.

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

## 6. Canonical sample fixture and time behavior

**MOB-014 B:** Fixture values are explicit demo/test data, never prefilled saved records in an empty student account. Use the frozen study clock **2026-10-06 09:35 Asia/Karachi** for visual reference review. It explains Tuesday 6 October, next Calculus class in 25 minutes, Tomorrow on 7 October, and the selected week 5–11 October. Production uses the actual clock and student timezone; the user’s current timezone is not a reason to overwrite their study setting.

| Entity | Fixture |
|---|---|
| Student | Sara Ahmed; initials SA; guest; university not added |
| Period | Fall 2026; no exact term boundaries supplied |
| Courses | Three rows in M07; 9 known credits |
| Physics overdue work | Physics lab report; 5 Oct 2026 17:00 study timezone |
| Database deadline | Database schema; 7 Oct 2026 17:00; Assignment; two reminder offsets |
| Calculus deadline | Calculus quiz; 8 Oct 2026 10:00; Quiz |
| Room | Campus Sustainability; Environmental Studies; final 9 Oct 2026 17:00 |
| Members | Sara Ahmed (SA), Ali Khan (AK), Maya Chen (MC), Omar Hassan (OH) |
| Task counts | 2 To do + 1 Doing + 3 Done = 6 active tasks; 50% complete |
| Named tasks | Write introduction (Ali); Prepare speaker notes (Omar); Build slides (Sara) |
| Reminder | Presentation practice; 8 Oct 2026 18:00 study timezone |

**MOB-015 D:** “3 days left” on the submission banner is a calendar-day difference in the study timezone, with exact due time also displayed; it is not a rounded guarantee of 72 hours remaining. Relative deadline words always have an accessible exact date/time/timezone. On timezone change and resume recompute relative labels and current-time selection. Format the displayed GMT offset for the event date rather than assuming every timezone has a fixed offset.

## 7. Academic arithmetic contract

### 7.1 Attendance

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

### 7.2 Weighted marks and grade targets

**MOB-017 B:** Each scored assessment contributes `(score/maximum)*weight` to the course’s 100 weighted points. Require positive maxima/weights, explicit ungraded versus scored-zero state, and valid total weight exactly 100 at supported precision before definitive advice.

Fixture: Quizzes 18/20 at 20% → 18 contribution; Midterm 45/50 at 20% → 18; Final exam ungraded at 60% → 60 remaining. Thus earned `E=36`, assessed weight `C=40`, remaining `W=60`, lost `L=C−E=4`, maximum `E+W=96`.

For target `G=80`, needed contribution `G−E=44`; required average `100*44/60=73.333…%`. A sufficient two-decimal minimum rounds upward to **73.34%**. With a sole whole-number-mark final /100, ceil gives **74/100**, producing `36+0.74*60=80.4`; 73/100 produces 79.8 and fails. Breakdown tiles 36+44+16+4 total 100; Extra possible is remaining capacity beyond the target, not extra earned credit.

When `E>=G`, show target secured under the configured simple weighting rules. When `G>E+W`, show unreachable and the shortfall; target 97 is unreachable by one course point. With `W=0`, display final result rather than dividing. With no scored work, show no marks recorded; ungraded work is not an F. With incomplete weights/rules or unsupported hurdles/bonuses, suppress definitive claims and state the missing input.

### 7.3 Grade mapping and GPA

**MOB-018 B:** With no mapping rounding, 79.95 maps to B+, 80 to A−, 84.5 to A−, 85 to A, and 100 to A in M14’s example. Decimal results must never fall into a gap created by treating “80–85” as integer-only. Display formatting does not change eligibility. Rounding policy is applied only when explicitly configured and saved; inverse grade targets honor that policy, while an explicit raw percentage target retains its raw meaning.

GPA is `sum(points*credits)/sum(credits)` across compatible saved results with valid positive credits. For points/credits 4/3, 3/4, 3.67/2: `31.34/9=3.482222…`, displayed 3.48. Missing scores/credits/scales show coverage and exclusion reasons; no invented credits, zeros, or final semester GPA. A goal of 3.50 does not prove any individual course target or achieved GPA. Raw 3.496 displayed as 3.50 does not meet a raw 3.50 goal without a governing institutional rounding rule.

## 8. Data meaning and cross-screen consistency

**MOB-019 B:** The frontend consumes canonical account-scoped entities, not independent per-screen demo arrays:

| Entity | Minimum meaning needed by these screens |
|---|---|
| Profile/preferences | Stable identity, name/initials, optional university, account/link state, theme, study timezone, default attendance, notification preferences |
| Academic period/course | Stable owner-scoped IDs, period, name/code/color, optional credits, requirement, selected grading version |
| Session/occurrence | Weekdays/local times/timezone/room, optional period bounds, stable dated occurrence ID, cancellation/reschedule state |
| Personal deadline | Owned course, title, top-level type/subtype, due instant/timezone, notes, pending/done, reminder offsets, revision |
| Attendance | Student + occurrence, Attended/Missed or absent record, revision and save state |
| Grading/assessment/target | Rule version/bands/policy; scores/maxima/weights/ungraded; raw or grade course target; separate semester goal |
| Room/task | Membership/permission, final deadline, task owner/status/due/revision, completion actor and credited owner |
| Chat/resource/reminder | Room-scoped IDs, author/time, safe text/link/reference, pin provenance, event timezone/revision |

Shared consistency requirements: class save updates timetable/Overview/course details; deadline completion updates Pending/Done/Overview counts; attendance correction updates risk cards/alert; marks correction updates planner/breakdown; task transitions update status counts/progress/Overview/chat references; structured reminder changes update board/Overview. Do not claim saved status before canonical acknowledgement. Late responses after identity change or deletion cannot repopulate old private data.

## 9. Shared non-happy-path states

**MOB-020 B:** Every collection and editor must implement the applicable states below. Loading must not briefly display fake zeros or old-account content.

| State | Required UI behavior |
|---|---|
| Initial loading | Shape-matched placeholders or labelled progress; preserve shell; avoid a full-screen block for unrelated sections |
| Empty | Explain the specific empty domain and show its real create/setup action |
| Filtered empty | Explain no matches and offer clear/change filter without implying data was deleted |
| Partial/missing setup | Display available facts and precise blockers; no fabricated grade/attendance/GPA |
| Save in progress | Visible Saving state, prevent duplicate logical submissions; keep draft |
| Saved | Update canonical dependent views and show brief accessible confirmation |
| Recoverable failure | Inline error + retry; keep draft and prior saved values; duplicate-safe retry |
| Offline/stale | Label last known data; initial scope disables writes with drafts retained, no unapproved offline queue |
| Conflict | Preserve current server values and local draft; review/reload/reapply explicitly |
| Deleted/unavailable | Explain target unavailable and offer back; no accidental recreation |
| Session expiry | Safe reauthentication; do not leak cached private content into another account |
| Permission denied | Clear inaccessible room/resource content and subscriptions, present neutral return action |
| Platform permission denied | Show real OS permission state and settings guidance; do not loop prompts |

**MOB-021 D:** Forms use persistent labels and inline actionable validation, scroll/focus the first error, and preserve all other fields. User-entered strings wrap or truncate with a way to read full content; long names never push controls offscreen. Picker cancellation leaves the previous value. Destructive confirmations name the target and consequence. Accessibility announcements report completion/failure without announcing every countdown minute.

## 10. Unpictured supporting surfaces

**MOB-022 O:** The following are required by visible controls or inherited behavior but lack supplied visual designs. Reuse shared components and define them before claiming full journey completeness; they are not additional supplied screens.

| Surface | Minimum necessary contract |
|---|---|
| Profile/account | Edit name/university, truthful guest/link state, recoverable Google flow |
| Period and course editor | Required name/ownership; optional credits/code/color; period boundaries; setup without grading |
| Occurrence/session detail | Actual date/time/timezone/room, conflict/cancel state, edit-one-versus-recurrence choice |
| Deadline detail/edit | Same M06 fields, saved identity, pending/done/reopen, no implicit mark entry |
| Attendance marking/history | Eligible occurrence list, dates/times, Attended/Missed/Unmarked, correction/clear, history filters |
| Semester target/assessment editor | Goal/scale validation; score/max/weight/ungraded and increment controls; missing/excess total |
| Rooms list/create/join | Empty state, private invite flow, named identity, room limit checks, deadline/timezone |
| Task editor/status actions | Title, same-room owner/Unassigned, status, due date/time, retry/conflict handling |
| Library | Private files/links/notes, upload states, safe retrieval, pin attribution; configured size/type validation |
| Room reminders | Create/edit/cancel structured events; timezone, upcoming/past, same-room references |
| Room Activity | Trusted actor/action/time; read-only history, no implied Leader powers |
| Reminder timing/notification center | Real supported offsets/channel states; unread state, event destinations |
| Account deletion | Actual deletion/shared retention policy and final confirmation; no invented purge promise |
| Dark theme | Verified surface/ink/border/status/selected palette across all fourteen screens |

## 11. Acceptance and verification plan

These are release checks for future implementation, not results achieved by writing this document.

| ID | Scenario and required result |
|---|---|
| MOB-AC-01 | Inspect all fourteen screens with the frozen fixture: hierarchy, section order, labels, icon roles, selected states, card colors, dividers, and primary actions match their mapped references except documented corrections |
| MOB-AC-02 | Launch an empty guest account: no Sara/course/room/grade fixtures appear as saved data; setup actions lead to working editors |
| MOB-AC-03 | Create course → recurring class → deadline: persisted values survive reopening and all related overview/list/detail views agree |
| MOB-AC-04 | Under frozen clock, Tue 6 selected, 10:00 class starts in 25 minutes; after class start/end and local midnight current labels update correctly |
| MOB-AC-05 | Select Day/Week, navigate week/month boundaries, switch period, inspect overlapping and empty days; no lost selection or hidden conflict |
| MOB-AC-06 | Complete/reopen a deadline via its circle: row navigation stays separate, counters change once, failed retry duplicates nothing, overdue/due-now boundaries are correct |
| MOB-AC-07 | Submit invalid end time, missing weekday, invalid local time, empty title, wrong-owner course: specific error, preserved draft, no write |
| MOB-AC-08 | Run all §7 attendance fixtures, zero records, 0/100/unset minimum and near-threshold rounding; exact advice and completeness warnings remain correct |
| MOB-AC-09 | Run §7 marks fixtures: 73.34%, 74/100, 36/44/16/4, maximum 96%; zero versus unknown, incomplete weights, multiple remaining assessments, unreachable and finished states are distinct |
| MOB-AC-10 | Enter overlapping/gapped grading bands, duplicate labels, invalid scale/points; save is blocked without replacing valid rules; mapping boundaries and historical versions pass |
| MOB-AC-11 | Change semester goal and course target independently; calculate credit-weighted GPA with partial coverage; never label target as actual |
| MOB-AC-12 | Switch To do/Doing/Done, complete/reopen tasks, retry sends/pins: counts remain canonical; everyone in the room can edit, outsiders cannot read/write |
| MOB-AC-13 | Read older chat during incoming messages, open task/resource, pin twice, lose membership, reconnect: reading position preserved, no duplicates or private data leak |
| MOB-AC-14 | Open every row/button/tab/back action from its documented caller; correct selected tab, course/period/room context, draft protection, and return destination |
| MOB-AC-15 | At widths 320/390/430, short height, and 200% text: all essential content/actions remain reachable; no page-level horizontal overflow; keyboard never hides editor/composer actions |
| MOB-AC-16 | VoiceOver/TalkBack and external keyboard review: persistent field labels, minimum targets, checked/selected state, exact dates, progress semantics, contrast and meaningful error announcements |
| MOB-AC-17 | Toggle Light/Dark/System and resume after OS appearance change; saved choice respected; every status remains readable without color alone |
| MOB-AC-18 | Simulate independent module loading/failure/offline/session switch: useful sections remain available, drafts survive safe failures, old identity data clears |
| MOB-AC-19 | Notification control reflects real platform permission; failed/denied enabling never claims delivery; changing an event invalidates obsolete reminder revisions |
| MOB-AC-20 | Initial reference-sized Overview and room remain usable within the product’s three-second target on a recorded representative device/network profile; measure native results separately from web benchmarks |

Visual review should use normalized in-phone crops rather than matching the outer presentation canvas. Record device, logical viewport, font scale, OS, clock/timezone, and fixture revision. Overlay comparisons must tolerate native OS status/home indicators and font rasterization, while checking content edges, typography hierarchy, line wraps, padding, card geometry, and visible actions. Use text/status comparisons alongside screenshots; pixel similarity cannot verify arithmetic or permissions.

## 12. Reference conflicts and adopted resolutions

| Observation | Resolution |
|---|---|
| Screenshot date is 6 Oct; form shows 7 Oct but calls it Tomorrow elsewhere | Freeze demo clock at 6 Oct 09:35 Asia/Karachi; compute production labels from actual time |
| Overview displays 3 deadlines this week but only 2 upcoming rows | Two upcoming plus one overdue in sample; counter and drilldown use same current-week range; operational Overview also exposes overdue section |
| Overview warning says Databases while course title is Database Systems | Use canonical Database Systems for production; shortening is decorative copy, not another course |
| More is ellipsis on most sheets, hamburger on Timetable/Deadlines | Adopt ellipsis consistently |
| Deadlines tab icon alternates calendar/document/clipboard | Adopt document/clipboard consistently for Deadlines, calendar for Timetable |
| Academic progress shows Overview selected despite workspace-menu access | Keep it inside Overview stack, with caller-aware Back |
| Attendance cards are in course order, while Phase 3 requires risk sorting and bars | Operational list sorts risk-first and includes proportional bars; reference text/status styling remains |
| Room board shows four internal tabs; older product rules also require Activity | Provide Activity through overflow; Chat stays a separate full-screen surface |
| A Lab report badge appears outside the four type filters | Treat as Assignment subtype, not an extra required top-level type |
| Browser notifications appears in a native mobile design | Device notifications on iOS/Android, Browser notifications only on web |
| Multiple images use different font/button/icon treatments | Establish common components with the explicit per-screen hierarchy; exact font and tokens require visual calibration |
| OS time is always 9:35 and home indicator varies | Let native OS render both; freeze simulator clock for visual fixtures only |
| Sample room countdown says 3 days left | Calendar-day wording with exact due time, not a 72-hour remaining-duration calculation |
| Sample “University not added” coexists with custom scale | Valid: manually configured named grading rules do not require a university profile |
| Settings says Google keeps data safe | Use only truthful sync/recovery copy supported by implementation |
| Exact hex values/font names/dimensions are unavailable | §3 tokens are estimated defaults; never claim pixel-exact extraction from the reference |

Open decisions before affected release: exact fonts/logo assets; dark palette; full supporting-screen layouts; device notification delivery approach; title/notes limits; account linking conflict recovery and actual retention/deletion policy. These do not block the present specification, and this document does not silently resolve backend or launch policy.
