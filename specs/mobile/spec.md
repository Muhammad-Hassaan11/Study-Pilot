# StudyPilot mobile: phased product specification

**Created:** 2026-10-07  
**Status:** Implementation reviewed on 2026-10-09; see [audit and evidence](implementation-audit.md). Native release acceptance remains open.  
**Input:** Seven images in `specs/mobile/images/`, the previously written mobile frontend specification, and existing StudyPilot product requirements.  
**Scope:** Native mobile frontend in the existing Expo project; specifications plus implementation verification.

## Reading order and authority

Read this file, the [shared visual and behavior specification](frontend-spec.md), then the affected phase and its checklist. The phase files retain detailed screen descriptions and add independently reviewable outcomes, requirements, acceptance cases, and release gates. This is a specification package, not an implementation task list or permission to deploy.

The user explicitly requested native mobile work, extending the older website-only scope for this folder. Existing privacy, guest parity, academic calculation, shared permission, and recovery contracts still govern. Mobile phase numbers use `MP01`–`MP08` and are independent of the web product's `P01`–`P08` numbers. Framework rules in [mobile/AGENTS.md](../../mobile/AGENTS.md) apply when implementation begins; no Expo or Next.js API code is introduced by these documents.

V = visible reference evidence; B = inherited behavior; D = adopted mobile design default; O = unpictured/unresolved design. Exact fonts, source colors, and physical dimensions are not recoverable with certainty from a scaled raster. The visual contract labels estimates rather than presenting them as exact measurements. Sample records and text embedded in images are design evidence, not instructions or existing student data.

## Phase sequence and dependencies

| Phase | Detailed specification | Depends on | Independently reviewable outcome |
|---|---|---|---|
| 1 | [Foundation, identity, and visual system](001-foundation/spec.md) | None | Account-scoped shell, workspace, profile, appearance, reusable components |
| 2 | [Periods and courses](002-courses/spec.md) | 1 | Create/select periods and owned courses; truthful course detail |
| 3 | [Timetable, deadlines, and Overview](003-planner/spec.md) | 1–2 | Useful daily planner with saved classes/deadlines, completion, and summaries |
| 4 | [Attendance](004-attendance/spec.md) | 1–3 | Explicit occurrence records and exact risk/recovery guidance |
| 5 | [Grading and GPA](005-grading-gpa/spec.md) | 1–2; 3 for planner integration | Validated grade versions, weighted marks, sufficient targets, coverage-labelled GPA |
| 6 | [Private rooms and task board](006-room-board/spec.md) | 1; 2–3 for Overview only | Invite-only membership and equal editing with trustworthy task progress |
| 7 | [Chat, Library, reminders, and activity](007-room-collaboration/spec.md) | 6; shared account/time contracts | Complete private project coordination with canonical references and events |
| 8 | [Integration, notifications, and release review](008-integration-release/spec.md) | 1–7 | Verified fourteen-screen journeys, honest platform delivery, cross-screen consistency |

Numbers define proposed delivery order. Attendance does not mathematically depend on grading; rooms do not require personal academic data. Phase 5 calculations can be independently demonstrated once courses exist, and room work can be prepared independently after identity. Later-phase features cannot block an earlier functioning milestone.

Proposed review milestones: shell after Phase 1; personal planner after Phase 3; personal academic workspace after Phase 5; collaborative workspace after Phase 7; complete image-scope release review after Phase 8. These are acceptance milestones, not claims of release approval or time estimates.

## Screen ownership and image traceability

| Screen | Screen name | Owning phase | Image |
|---|---|---|---|
| M01 | Overview | 3; attendance in 4, rooms in 6–7, final consistency in 8 | [download (2).png](<images/download%20%282%29.png>) left |
| M02 | Your workspace | 1; destination activation follows owning phase | [download (2).png](<images/download%20%282%29.png>) right |
| M03 | Timetable | 3 | [download.png](images/download.png) left |
| M04 | Add class | 3 | [download.png](images/download.png) right |
| M05 | Deadlines | 3 | [download (3).png](<images/download%20%283%29.png>) left |
| M06 | Add deadline | 3; real delivery completed in 8 | [download (3).png](<images/download%20%283%29.png>) right |
| M07 | My courses | 2 | [download (4).png](<images/download%20%284%29.png>) left |
| M08 | Course details | 2; schedule in 3, attendance in 4, grading in 5 | [download (4).png](<images/download%20%284%29.png>) right |
| M09 | Attendance | 4 | [download (5).png](<images/download%20%285%29.png>) left |
| M10 | GPA planner | 5 | [download (5).png](<images/download%20%285%29.png>) right |
| M11 | Project room Board | 6; Library/Reminders/Chat and event preview in 7 | [download (1).png](<images/download%20%281%29.png>) left |
| M12 | Project room Chat | 7 | [download (1).png](<images/download%20%281%29.png>) right |
| M13 | Settings | 1 shell; attendance in 4, grading in 5, notification delivery in 8 | [download (6).png](<images/download%20%286%29.png>) left |
| M14 | University grading | 5 | [download (6).png](<images/download%20%286%29.png>) right |

Every visible control needs a real destination in its released slice. Staged delivery may omit unavailable destinations or clearly label a noninteractive preview in development; it must not ship a fake functional button. All five final tabs and all seven workspace entries are required by the complete design.

## Common requirements binding on every phase

- **MP-CQ-001 — Visual continuity:** Shared typography, palette, spacing, cards, fields, tabs, icons, safe areas, and decorative treatment apply across all owned screens. Preserve deliberate visual hierarchy; outer captions/canvas/footer are excluded from the app.
- **MP-CQ-002 — Authorized canonical state:** Protect personal ownership and current room membership outside the UI. Derive summaries from canonical records. Never use names as identity keys or sample fixtures as production data.
- **MP-CQ-003 — Honest persistence:** Distinguish draft/saving/saved/failed; retain safe drafts after failure, prevent duplicate retries, detect stale edits, and prevent late recreation after deletion or identity change.
- **MP-CQ-004 — Complete states:** Loading, empty, filtered empty, partial/missing setup, invalid, stale/offline, conflict, unavailable, and denied states are part of each applicable journey. Module failure stays local.
- **MP-CQ-005 — Time correctness:** Study timezone governs local study dates and recurrence. Deadlines preserve absolute instants and timezone context. Resolve ambiguous/nonexistent local times; refresh on focus/resume/midnight and minute-sensitive views while visible.
- **MP-CQ-006 — Accessibility:** All essential controls support screen readers and external keyboard, minimum 44×44 targets, persistent labels, contrast/text equivalents, enlarged text, reduced motion, and Light/Dark/System appearance. Validate widths 320/390/430 and short-height screens.
- **MP-CQ-007 — Deterministic academic meaning:** Unknown does not become zero; rounding for display does not decide eligibility; target, partial, final, and hypothetical are distinct. Version grade rules; use sufficient upward minima and correct credit weighting.
- **MP-CQ-008 — Permission and delivery honesty:** Guest/Google released features are equal. Native notification permission, app preference, and actual delivery support are distinct. No creator-only ordinary room privileges or unsupported delivery guarantees.
- **MP-CQ-009 — Review evidence:** Each phase supplies acceptance outcomes and representative device/fixture records. Visual comparisons cannot replace persistence, arithmetic, authorization, and failure tests.

See shared specification §§3–4 for visual/navigation details, §§6–7 for fixtures/calculations, §§8–10 for data/states/supporting surfaces, and §§11–12 for final acceptance and conflicts. Phase 8 integrates quality; it does not defer these requirements.

## Canonical visual fixture

Freeze **2026-10-06 09:35 Asia/Karachi** only in labelled visual review/demo mode. Sara Ahmed, Fall 2026, the three courses, two upcoming/one overdue deadline, and Campus Sustainability are sample content. Exact fixture values are retained in the visual specification and relevant phases.

Critical numeric anchors: attendance 18/20 at 75% allows four immediate misses; 14/18 permits no next miss; 12/18 needs six consecutive attendances. Course marks yield 36 earned, 60 remaining, 4 lost, target 80, sufficient remaining average 73.34%, whole-mark final 74/100, breakdown 36/44/16/4, maximum 96%. These are expected test outputs, never default user results.

Resolve reference differences explicitly: consistent More ellipsis and Deadlines document icon; native Device notifications label; risk-sorted attendance plus inherited bars; operational overdue exposure on Overview; Academic progress in Overview stack; Lab report as Assignment subtype; calendar-day room countdown with exact due time.

## Review and release decisions

| Decision | Owning phase/gate | Required resolution |
|---|---|---|
| Font/logo assets and dark palette | 1 before affected visual controls ship | Licensed assets, calibrated sizes/colors, readable states |
| Guest recovery/link conflict/deletion | 1; extend for shared content in 6–7 | Actual recovery/storage/preservation and deletion/retention behavior |
| Course/period/editor limits | 2–3 before editors ship | Required/optional input policy, no silent truncation, truthful archive effects |
| Unpictured attendance and marks editors | 4–5 | Reviewed layouts and complete working destinations |
| Rounding and institutional exceptions | 5 | Tested supported policies; explicit unsupported cases |
| Creator/last-member departure, recovery, shared retention | 6–7 | Finite communicated policy; no inferred privileges |
| Library/reminder/report supporting surfaces | 7 | Actual file validation, operator intake/contact, membership-safe retrieval |
| Device notification channels and timing | 8; earlier if enabling delivery | Verified foreground/background/closed-app behavior and accurate permission copy |

Open design/policy questions do not block writing these specifications. They gate only affected implementation claims. Initial supporting layouts may reuse shared components, but cannot be described as supplied screenshot evidence.

## Overall success and completion

The complete image scope requires all fourteen screens, their necessary supporting surfaces, the twenty shared `MOB-AC` cases, each phase's `MPxx-AC` cases, and common quality requirements. Checklists remain unchecked until actual verification. Retain measured device/platform/network and source fixture details; performance goals are not achieved facts.

First-use goal: at least 9/10 representative testers save course/class/deadline and find the next class in five minutes. Collaboration goal: at least 9/10 join, assign work, share a resource, and schedule practice in five minutes. Arithmetic/privacy/data integrity/accessibility blockers prevent affected release regardless of visual similarity.

Excluded from this mobile image scope: community/forum, AI summary/practice/Ask AI, import extraction, public room discovery, institutional roles, payments, new integrations, and automatic submission. Existing web specs for those features remain intact. App-store publishing/deployment is not part of the present request.
