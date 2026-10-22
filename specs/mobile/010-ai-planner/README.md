# AI planner: chat and voice instructions to saved study plans

Created: 2026-10-11. Status: specification only; implementation and release verification have not started. Requirement prefix: AIP.

## Outcome

A student describes what they want by typing or speaking, and StudyPilot creates or updates their classes, timetable, personal tasks, exams, and reminders. The student does not fill in editor forms, copy an AI answer into fields, or upload an image. Complete instructions save automatically. When essential information is missing, the assistant asks a short question in the same conversation and finishes the action after a typed or spoken answer.

Example: “Physics every Monday from 10 to 11 AM in room 204, starting next week. Add an exam on November 20 at 9 AM and remind me one day before.” The assistant resolves the course and dates, creates the authorized records, and returns a factual receipt with links to the saved items. It must never say “saved” based only on generated text.

This scope was explicitly requested for **classes, tasks, exams, and reminders**, with **both chat and voice** added on 2026-10-11. OCR remains excluded. The implementation target is the existing Expo mobile application, including its Expo web build. The separate Next.js web application is not included in this delivery. Nothing in this specification authorizes application implementation, a production migration, deployment, or a paid API call as part of the current documentation task.

## Specification map and delivery order

2026-10-13: [Phase 6: Groq planning and text](phase-6-groq-migration.md) adds the
authorized provider migration and its implementation/release checks. Its scope
supersedes the original documentation-only authorization for this migration.

| Phase | Document | Deliverable |
|---|---|---|
| 1 | [Domain contracts and trusted execution](phase-1-contracts-and-execution.md) | Canonical data extensions, structured planning, atomic execution, authorization, idempotency |
| 2 | [Chat experience, courses, and classes](phase-2-chat-and-classes.md) | Discoverable mobile chat, follow-up questions, automatic course/class creation, timetable edits |
| 3 | [Voice input and spoken replies](phase-3-voice.md) | Push-to-talk instructions, visible transcription, spoken follow-ups, microphone lifecycle |
| 4 | [Tasks, exams, and reminders](phase-4-tasks-exams-reminders.md) | Personal tasks, academic deadlines, exam scheduling, reminder creation and delivery states |
| 5 | [Recovery, privacy, and release](phase-5-reliability-and-release.md) | Undo, durable recovery, concurrency, provider setup, privacy, observability, release controls |
| 6 | [Groq planning and text](phase-6-groq-migration.md) | Replace Gemini planning with Groq strict structured output; retain trusted execution |
| Verification | [Acceptance matrix and release checklist](acceptance.md) | Requirement-to-test scenarios and evidence checklist; all implementation gates initially open |

Phase 1 establishes shared contracts before mutation UI ships. The interaction and domain phases can be developed incrementally, but the feature must not be advertised as supporting both input modes and all four requested areas until all five phases pass their release gates. Existing eight-phase mobile numbering and the Overview/Focus work remain unchanged.

## Product rules

### Reference design and navigation decision — 2026-10-11

The supplied full-screen phone reference defines the **StudyPilot AI** conversation design. The separate bottom-navigation close-up defines the final app-wide navigation order: **Overview · Timetable · AI · Rooms · More**. Its Rooms destination takes precedence over the full-screen mockup's Exams tab. The central AI destination is a raised amber circular button with a dark sparkle icon and an “AI” label. It is a normal navigation destination, not an immediate microphone or submission action.

This explicitly supersedes the earlier Phase 10 instruction to preserve the old Overview/Timetable/Deadlines/Rooms/More order. Deadlines remains available from More, Overview links, and relevant saved-item links; Exams remains a filter of the canonical Deadlines screen. No planning functionality is removed. Apply the shared navigation consistently to all screens that already use bottom tabs, without adding tabs to modal editors.

The conversation reference contributes the back arrow, “StudyPilot AI” title, “Your study assistant” subtitle, Classes/Tasks/Exams/Reminders shortcuts, dark teal typed-message bubbles, mint voice-message bubbles with playback/waveform/duration/transcript, white saved-result cards, and text/microphone/send composer. The phone frame, simulated status-bar clock, and “AI ASSISTANT · CHAT & VOICE” caption are presentation artwork, not UI to reproduce. Sample dates, names, timestamps, and checkmarks are fixtures, never fabricated user data. See Phase 2 for behavior and Phase 3 for recording playback and retention.

| ID | Requirement |
|---|---|
| AIP-01 | Input is typed chat or explicit microphone recording, with a visible transcript in the same conversation. No OCR, camera, image recognition, timetable scanning, document upload, ambient listening, or wake-word activation is part of this feature. |
| AIP-02 | Sending an actionable instruction authorizes its scoped create/update operations. Complete, unambiguous requests commit automatically without a routine review/confirm screen. A user asking a question or requesting a preview does not authorize a write. |
| AIP-03 | Clarify only essential missing facts, ambiguous targets, ambiguous change scope, unresolved conflicts, or uncertain speech transcription of critical details. Ask in natural language; a typed or spoken answer works, and optional reply chips are never required. Do not open a manual editor to finish a request. |
| AIP-04 | Use real account records and deterministic application validation. The model interprets language; trusted application code owns IDs, permissions, date validation, transaction boundaries, and persistence. |
| AIP-05 | Show an exact receipt after commit: action, affected item, absolute date/range, times, room if relevant, recurrence, timezone, and reminder status. Offer View and eligible Undo actions. Never claim successful OS delivery, attendance, grade updates, or other work that was not performed. |
| AIP-06 | A multi-item instruction is one operation group. Validate all actions before any write; commit all canonical domain changes together or none. Request clarification before creating partial supporting records. |
| AIP-07 | Reuse existing courses, periods, schedules, and deadlines where appropriate. Do not create a duplicate course for each class or a second deadline merely because the user calls an assignment a “task.” |
| AIP-08 | Google-linked account verification remains required. AI capability does not introduce guest mode, cross-account access, room membership bypasses, or account-setting changes. |
| AIP-09 | Leave the existing manual editors available as alternate entry points. Chat-created records are ordinary app records, visible and editable through the same screens. Use the reference-led Overview/Timetable/AI/Rooms/More navigation; keep all deadlines and exams reachable through More and contextual links. |
| AIP-10 | The chat controls personal planning only in this release. A physical classroom such as “room 204” is a location string, not a collaborative Project room. |

## Supported action boundary

| Area | Included | Explicit boundary |
|---|---|---|
| Academic setup | Create a missing course; create an undated “My studies” period when no periods exist; use an existing period when unambiguous | Do not invent credits, codes, term dates, attendance rules, or grading rules |
| Classes | Create one-off or weekly recurring classes; edit room/time for one future occurrence or an explicitly scoped future series; attach an optional instructor | No automatic attendance, historical rewrite, arbitrary calendar recurrence, or implicit cancellation |
| Tasks | Create/update/complete/reopen personal tasks, with or without course and due time | Shared Project room tasks and assignments to other people are excluded |
| Exams | Create/update an Exam deadline with optional location and explicitly supplied duration/end time | Do not create marks, assessment weights, grading results, or an extra class for the same exam |
| Reminders | Set/update/remove reminders on supported personal items; create a standalone personal reminder | OS permission is required for device delivery; the AI cannot grant it or change global notification preferences |
| Questions | Answer planning questions from accessible canonical records; describe a proposed change without saving when requested | No general web research, private room reading, or external calendar/email access |

Permanent deletion, course archive/restore, class cancellation, account changes, Project room writes, invitations, messages to other people, focus timer control, and academic calculations are outside this version. Explain the boundary and offer an existing destination where appropriate; do not fabricate a successful action. Removing a reminder is included as a reversible personal scheduling update, not a domain-record deletion.

## Defaults that do not require forms

1. Use the profile study timezone unless the user supplies an unambiguous IANA timezone or locality that can be resolved. Clarify ambiguous abbreviations such as CST. Explicit timezone overrides apply only to the requested record, not the profile.
2. Use an exact existing course match only when unique in the relevant period. If a new course is named and the period is unambiguous, create it with blank code/credits/color and no invented metadata. If no periods exist, create “My studies” with blank term boundaries. Disclose that setup in the receipt. Multiple possible periods require a question.
3. A class requires a date/weekly pattern, start time, and end time or duration. Do not assume a one-hour class. Room and instructor are optional; save them as blank when omitted. “At 10” without enough AM/PM context needs clarification.
4. A date-only task or exam has a date-only due value, not a fabricated 23:59 deadline. A task with no due date is valid. A reminder needs an exact trigger time; ask for a time when its anchor has none.
5. A recurring class requires an explicit weekly instruction such as “every Monday.” “Monday” alone is one occurrence. Recurrence uses the selected period end if available; otherwise it has an explicit no-end state shown in the receipt. Never invent a semester end.
6. Do not add reminders unless requested, except when the user explicitly asks to apply their already configured reminder defaults. Required OS permission interaction is separate from creating the record.
7. When the user gives a correction while answering a clarification, merge it into the still-unsaved operation. After a receipt, a correction is a new update against the saved record.

These are adopted product defaults for implementation, not claims about existing behavior. Later changes should update the relevant numbered requirement and its acceptance case together.

## Inspected implementation baseline and required gaps

Inspection on 2026-10-11 covered `src/features/courses/model.ts`, `src/features/courses/provider.tsx`, `src/features/planner/model.ts`, `src/features/planner/provider.tsx`, `src/features/planner/time.ts`, `src/features/rooms/notification-model.ts`, `src/features/rooms/notifications.tsx`, `src/features/rooms/notification-platform.ts`, route/layout components, and backend migration/function patterns. This was source inspection, not a hosted database audit.

- Academic records already support periods, courses, revisions, and operation receipts. Course metadata does not currently contain an instructor.
- Classes currently use versioned weekly series and per-date exceptions. One-off classes and explicit recurrence end rules require a canonical extension; do not simulate them by creating a fake one-day academic period.
- Deadlines currently require a course, date, and time and support Assignment, Quiz, Exam, and Project. Generic undated tasks, course-free items, date-only deadlines, and standalone reminders require explicit model changes.
- Planner and academic providers currently save separate operations. Calling them in a client loop would permit partial saves. The requested atomic multi-item experience requires a backend batch contract.
- Deadline reminder validation accepts more offsets than the current alert generator supports. The generator currently filters to 15, 60, 180, 1440, 2880, and 10080 minutes. This mismatch must be resolved before arbitrary reminder offsets are promised.
- Personal device alerts are currently presented while the application is active. Guaranteed future OS scheduling while the app is backgrounded is not established by that implementation. Phase 4 defines the required delivery work and truthful platform limits.
- The inspected mobile dependency manifest has no dedicated audio-recording or speech-transcription integration. Voice requires SDK-compatible capture, a protected transcription adapter, optional speech playback, native permissions, and browser capability checks.
- Existing class/history protections, tombstones, Google identity checks, ownership rules, and deletion rules remain authoritative. AI is another entry point into those contracts, not a bypass.

## Definition of done

All requirements in these documents have traceable automated or manual evidence, migrations are backward compatible or explicitly version gated, mobile lint/typecheck pass, chat and normal editors agree on canonical data, and native reminder behavior is verified on supported devices. Stubbed model tests establish application behavior only; representative real-provider evaluations and hosted authorization tests are separate release gates. Until then, the feature remains unreleased or clearly limited to an internal test environment.
