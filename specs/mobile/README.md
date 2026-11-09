# StudyPilot mobile specifications

- **Offline/error interface (2026-10-14): [Reference-style recovery screens](013-offline-interface/spec.md)** — Four phases covering Overview offline status, AI interruption, saved project previews and room drafts. See [implementation and verification](013-offline-interface/verification.md).

- **Offline mobile scope (2026-10-13): [SQLite storage and synchronization](012-offline-sqlite/README.md)** — Detailed six-phase specification, existing-code baseline, implementation checklist, and native acceptance matrix. Phase 1 database foundation and Phase 2 native cache/access work are in progress; full offline editing remains pending.

- **Exams scope (2026-10-12): [Datesheet and preparation](011-exams/README.md)** — Detailed three-phase specification; datesheet implementation started.

- **AI planning scope (2026-10-11): [AI planner — chat and voice](010-ai-planner/README.md)** — Detailed specifications for automatic classes, tasks, exams, and reminders from typed or spoken instructions, with no OCR. Five implementation phases and an acceptance matrix; specification only.

- **New image and control scope (updated 2026-10-11): [Overview, Focus, and account controls](009-overview-focus/README.md)** — Three phases: Overview refresh; Focus sessions; removal controls, Google-only access, and optimization. Additive to the original eight-phase plan, with explicit policy overrides in Phase 3.

Created 2026-10-07 from the seven user-supplied mobile reference images.

- [Phased product specification](spec.md): start here for delivery order, dependencies, screen ownership, quality requirements, and release gates.
- [Shared frontend specification](frontend-spec.md): original fourteen-screen visual and behavior contract, fixtures, calculations, and shared acceptance criteria.
- [Canonical reference images](images/README.md): user-provided image-to-screen mapping in `images/`.
- [Documentation verification](verification.md): coverage/link checks and existing mobile tooling limitations.

| Phase | Detailed specification |
|---|---|
| 1 | [Foundation, identity, and mobile visual system](001-foundation/spec.md) |
| 2 | [Academic periods and course management](002-courses/spec.md) |
| 3 | [Timetable, deadlines, and daily Overview](003-planner/spec.md) |
| 4 | [Attendance recording and shortage guidance](004-attendance/spec.md) |
| 5 | [University grading, marks, and GPA planning](005-grading-gpa/spec.md) |
| 6 | [Private rooms, invitations, and shared task board](006-room-board/spec.md) |
| 7 | [Room chat, Library, reminders, and activity](007-room-collaboration/spec.md) |
| 8 | [Notifications, integration, and release verification](008-integration-release/spec.md) |

Later feature specifications:

- 2026-11-09 — [Career Tracker: add jobs from a link or text, board, follow-ups, progress, CV match and interview prep, later search](023-career-jobs/spec.md), with [AGENTS](023-career-jobs/AGENTS.md), [plan](023-career-jobs/plan.md), [tasks](023-career-jobs/tasks.md) and [implementation checklist](023-career-jobs/implementation.md).
- 2026-11-08 — [CV Templates: Resume or CV, photo on/off, designed templates, PDF that matches the preview](022-cv-templates/spec.md), with [AGENTS](022-cv-templates/AGENTS.md), [plan](022-cv-templates/plan.md), [tasks](022-cv-templates/tasks.md), [implementation checklist](022-cv-templates/implementation.md), and [approved mockup](022-cv-templates/images/README.md). Builds on [014 CV Maker](014-cv-maker/spec.md).
- 2026-11-03 — [Hisaab: pocket-money planner, budgets, goals, and Debit / Credit](021-hisaab/spec.md), with [AGENTS](021-hisaab/AGENTS.md), [plan](021-hisaab/plan.md), [tasks](021-hisaab/tasks.md), [implementation checklist](021-hisaab/implementation.md), and [approved mockups](021-hisaab/images/README.md).

Each phase includes prioritized journeys, detailed owned screens, numbered requirements, validation/data rules, acceptance scenarios, edge cases, measurable goals, exclusions, decisions, and a separate `checklists/requirements.md`. These documents define what must work; checklist items remain unchecked until implementation is verified.

Status: implementation spans all eight phases. See the [2026-10-09 implementation audit](implementation-audit.md) for completed fixes, executable evidence, and outstanding native/hosted/operational release gates. Do not interpret unchecked release checklists as missing application code or automated tests as full native acceptance.

Read the existing [product specification](../web/spec.md) and relevant phase requirements alongside this mobile specification. This request explicitly adds native mobile scope to the earlier website-only scope. Existing privacy, academic calculation, account parity, and recovery requirements still apply. The older Next.js framework constraint applies to the web app; this mobile folder uses its existing Expo/React Native foundation. No broader constitutional files are changed here.
