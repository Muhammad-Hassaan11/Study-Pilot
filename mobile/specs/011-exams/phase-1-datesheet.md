# Phase 1 — Datesheet and navigation

Status: code implemented; automated checks passed; visual and native acceptance pending. See [verification](verification.md). Prefix EX1.

## Screen requirements

| ID | Behavior |
|---|---|
| EX1-01 | Protected `/exams` route uses the existing brand/profile header, title "Exam datesheet", current browsed month/year and "All active courses" scope. Profile opens the existing profile route. |
| EX1-02 | Bottom tabs are Overview, Timetable, AI, Exams, More on every tabbed screen. Exams has a mint selected state and document icon. Rooms selects More after relocation. Existing Rooms and Deadlines entries in More remain functional. |
| EX1-03 | Show five equal date cells starting today initially, weekday below day, selected teal treatment, and a textual/accessible exam count plus visual marker for dates with exams. Previous/next move five calendar days; Today resets the strip and selection. Calendar arithmetic must survive DST, month and year boundaries. |
| EX1-04 | A selected-date section shows only incomplete exams on that day, including a purposeful empty message. Selecting another date cannot change the global next exam. Upcoming list shows all future incomplete scheduled exams, including records beyond the strip. |
| EX1-05 | Next-exam card has teal left border, calendar-day countdown (Today / Tomorrow / In N days), title, localized date/time, location and course code when known. Missing location reads "Location not set". Do not manufacture a preparation bar before preparation data exists. |
| EX1-06 | Compact exam rows contain date tile, title, time/location and chevron. Tap card or row to open the existing deadline editor by ID. Add exam opens that editor with validated Exam default; existing IDs always override creation defaults. |
| EX1-07 | Separate Past exams, Unscheduled exams and Completed exams sections preserve access to every active exam. Past incomplete records are not called upcoming. Stable ID breaks sorting ties. Date-only exams remain upcoming for the entire displayed day. |
| EX1-08 | Use existing planner loading/error/retry and cached-state handling. A loaded empty list shows "No upcoming exams" plus Add exam. Clock updates on route focus, resume and minute boundaries. Initial Today selection follows rollover until the user explicitly browses. |
| EX1-09 | Phase 1 omits the Preparation segment and checklist until Phase 2 supplies persistence. No inactive decorative buttons, fabricated percentages or checkbox actions. |

## Implementation boundaries

Create a pure exam selector outside routes. Input: planner data, academic courses, now and display timezone. Output: upcoming, past, unscheduled and completed arrays. Filter by canonical exam type and active course ownership. Sort by displayed date, then timed instant (date-only first within a date), then ID. Reuse planner providers and editor; add only a validated creation parameter to the editor. Use a virtualized list for exam rows.

## Acceptance

- EX1-A: Existing manual and AI-created exams appear without migration or duplication; other deadline types never appear.
- EX1-B: Archived courses disappear, unassigned exams remain, and original stored records are unchanged.
- EX1-C: Test just before/at/after timed start, date-only today/yesterday, mixed timezone dates, identical starts, completion, and unscheduled records.
- EX1-D: Five-day browsing works across December/January and leap day; date labels never use host timezone.
- EX1-E: Every tab and exam action opens its intended destination; Add exam starts with Exam selected; ordinary Add deadline still starts with Assignment.
- EX1-F: Lint and TypeScript pass. Visual acceptance at 320/390/430 widths and native navigation remain explicit release checks.
