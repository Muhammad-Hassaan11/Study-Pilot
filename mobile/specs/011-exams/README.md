# Exams: datesheet and preparation

Created 2026-10-12 from the supplied Exams mobile reference. This is additive to the planner and AI planner specifications. Delivery starts with Phase 1; preparation persistence and release acceptance are subsequent work, not implied complete by the first screen.

## Product contract

Students can find their next exam, browse exam dates, open an exam for editing, and eventually manage revision topics and today's preparation. Use the supplied cream background, dark teal text, mint surfaces, compact white exam cards, five-day strip, and orange central AI action. Retain theme tokens and accessible font scaling. Reference text is fixture data, never production content.

The primary navigation becomes Overview / Timetable / AI / Exams / More. This supersedes the earlier Rooms tab requirement in 009. Rooms and Deadlines remain available in More and through existing links. Existing URLs, notifications, AI-created exams, and planner editing continue to work.

## Delivery order

1. [Datesheet and navigation](phase-1-datesheet.md): real planner exam projection, calendar browsing, next exam and editor integration.
2. [Preparation](phase-2-preparation.md): persisted exam topics, daily tasks, completion and progress.
3. [Reliability and release](phase-3-release.md): ownership, recovery, accessibility, visual and native acceptance.

## Shared domain decisions

- The sole exam record is a planner deadline with `type: Exam`. Do not create a parallel schedule or duplicate AI-created records. Editing and reminders use the canonical planner pipeline.
- Course archive filtering uses `activePlanner`; unassigned exams remain visible. Phase 1 includes all active courses and labels the scope honestly. A semester name appears only when an explicit period filter is added, never inferred from the device month.
- Profile timezone controls datesheet display and day selection. Timed records use their resolved instant; date-only records preserve their calendar date and display "Time not set". Unscheduled exams have their own group, never an epoch date.
- The next exam is the earliest incomplete, non-past scheduled exam, independent of the selected date. Past incomplete exams remain accessible separately. Completion is explicit; passing the exam start never marks it done.
- Preparation completion is separate from exam completion and Focus session credit. No inferred revision percentage from time spent or course attendance.
- Loading, successful empty, cached, and failed reads are distinct. Existing owner-scoped providers remain authoritative; no new dependency is required for Phase 1.

## Reference fixture

Freeze 2026-10-10 09:00 in Asia/Karachi. Applied Physics / PHY101: Oct 13 09:00, Hall A; Calculus II: Oct 16 10:00, B-204. Select Oct 10 and show Oct 10–14. Physics has four revision topics, two complete, giving 50%. Today's tasks include completed "Review vectors & motion" and incomplete "Practice Newton's laws". The screenshot percentage and checklist represent different denominators. Fixture data must only enter isolated tests or previews.

## Non-goals

No OCR, exam prediction, automatic exam completion, grade calculation changes, or publication of a university datesheet. AI planning retains its existing confirmation and persistence rules.
