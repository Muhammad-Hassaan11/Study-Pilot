# Jarvis — Tasks

Task list by phase. `[P]` marks a task that can run in parallel with the other `[P]` tasks in the same phase, because they touch different files. Acceptance checks are in [implementation.md](implementation.md). Paths are relative to `mobile/` unless they start with `backend/`.

## Phase 1 — Logic and backend

| ID | Task | Files |
|---|---|---|
| T1.1 | Intent types, local expense routing via the Hisaab parser, confirm-card text | `src/features/jarvis/intents.ts`, `tests/jarvis-intents.test.ts` |
| T1.2 [P] | `jarvis-intent` schema and `cleanIntent()` | `backend/supabase/functions/_shared/jarvis.ts`, `backend/tests/jarvis.test.mjs` |
| T1.3 | The `jarvis-intent` action in `mobile-ai-planner` | `backend/supabase/functions/mobile-ai-planner/index.ts` |
| T1.4 [P] | Workout reminder schedule (pure) | `src/features/wellness/reminders.ts`, `tests/workout-reminders.test.ts` |

## Phase 2 — Jarvis sheet (typed)

| ID | Task | Files |
|---|---|---|
| T2.1 | `/jarvis` screen: text box, reading state, confirm card, Save · Edit · Cancel | `src/app/jarvis.tsx`, `src/app/_layout.tsx` |
| T2.2 | A save path for each intent | `src/features/jarvis/save.ts` |
| T2.3 | Personal reminders list and scheduler (family `jarvis`) | `src/features/jarvis/reminders.ts` |

## Phase 3 — Voice

| ID | Task | Files |
|---|---|---|
| T3.1 | Record → transcribe → confirm in the sheet (reuse the AI Planner voice) | `src/app/jarvis.tsx` |

## Phase 4 — Notification and settings

| ID | Task | Files |
|---|---|---|
| T4.1 | Channel, category, sticky post and remove | `src/features/jarvis/notification.ts` |
| T4.2 | Provider: setting per account, post on start, remove on sign-out, route speak/type responses | `src/features/jarvis/provider.tsx`, `src/features/planner/schedule-platform.ts` |
| T4.3 | Settings row and the first-run Overview card | `src/app/settings.tsx`, `src/app/overview.tsx` |
| T4.4 | **Device check:** buttons and typed reply on a real Android phone (Phase 4 gate) | — |

## Phase 5 — Workout reminders UI and release

| ID | Task | Files |
|---|---|---|
| T5.1 | "Remind me" (time and days) in Wellness, plus the scheduler mounted in the layout | `src/features/wellness/overview.tsx`, `src/app/_layout.tsx` |
| T5.2 | Browser test of `/jarvis` | `tests/browser/jarvis.spec.cjs` |
| T5.3 | User deploys `mobile-ai-planner`; device checks; APK | — |
