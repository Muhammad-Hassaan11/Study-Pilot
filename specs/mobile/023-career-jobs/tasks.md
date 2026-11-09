# Career Tracker: Jobs, Matching and Progress — Tasks

Task list by phase. `[P]` marks a task that can run in parallel with the other `[P]` tasks in the same phase, because they touch different files. Acceptance checks are in [implementation.md](implementation.md) under the same number. Paths are relative to `mobile/` unless they start with `backend/`.

## Phase 1 — Data and pure logic

| ID | Task | Files | Spec |
|---|---|---|---|
| T1.1 | Read the career migration and the `mutate_mobile_career` RPC; decide whether the new fields need a migration, and record the answer | `backend/supabase/migrations/202610150002_mobile_career.sql`, implementation.md | §8, plan §3 |
| T1.2 | Optional fields on `CareerApplication`; `parseCareer` defaults; structured status activity; `statusChangedAt` set in `save()` | `src/features/career/model.ts`, `provider.tsx`, `tests/career-jobs.test.ts` | §8, FR-022 |
| T1.3 [P] | `jobs.ts`: `classifyInput`, blocked hosts, `dedupe`, `toDraft` | `src/features/career/jobs.ts`, `tests/career-jobs.test.ts` | FR-001–007 |
| T1.4 [P] | `progress.ts`: columns, nudges, weekly stats, response rate | `src/features/career/progress.ts`, `tests/career-progress.test.ts` | FR-020–026 |
| T1.5 [P] | `match.ts`: `cvText` without contact data, skill normalising, diff | `src/features/career/match.ts`, `tests/career-match.test.ts` | FR-040 |
| T1.6 | Migration and backend test, **only if T1.1 says so**; the user runs `db push` | `backend/supabase/migrations/…`, `backend/tests/career-jobs.test.mjs` | plan §3 |

## Phase 2 — Import (Part A)

| ID | Task | Files | Spec |
|---|---|---|---|
| T2.1 | `job-extract` action: JSON schema, enum and length validation, 20k cap | `backend/supabase/functions/mobile-ai-planner/index.ts`, backend tests | FR-004 |
| T2.2 | `mobile-job-page` function: https only, DNS and private-IP checks, redirects, caps, JSON-LD and OG parse, rate limit | `backend/supabase/functions/mobile-job-page/index.ts`, `backend/tests/job-page.test.mjs` | FR-002, FR-003 |
| T2.3 | Client calls `readPage` and `extractJob`, with offline and AI-off fallbacks | `src/features/career/import.ts` | FR-006 |
| T2.4 | `/career-import`: paste field, clipboard offer, reading state, review form with AI labels, duplicate warning, Save | `src/app/career-import.tsx`, `src/app/_layout.tsx` | §5 A, FR-005, FR-007 |
| T2.5 | **+ Add job** menu on `/career` (Paste a job · Enter manually · Find jobs (hidden until Part D)) and an "Open Indeed search" link | `src/app/career.tsx` | §5 A |
| T2.6 | User deploys `mobile-ai-planner` and `mobile-job-page`; device test with 10 samples | — | §12 |

## Phase 3 — Board, nudges, progress (Part B)

| ID | Task | Files | Spec |
|---|---|---|---|
| T3.1 | List \| Board switch, board columns, card ⋮ **Move to…** | `src/app/career.tsx`, `src/features/career/components.tsx` (new) | FR-020, FR-021 |
| T3.2 | Nudge cards with Snooze and Done; deadline nudges | same | FR-022, FR-023 |
| T3.3 | Progress panel: weekly goal (editable), totals, response rate | same, `provider.tsx` (goal setting) | FR-024, FR-025 |
| T3.4 [P] | Optional follow-up reminder through `features/career/reminders` | `reminders.native.ts` | plan §5 |

## Phase 4 — Match and prepare (Part C)

| ID | Task | Files | Spec |
|---|---|---|---|
| T4.1 | `cv-match` and `interview-prep` actions, with server checks (`have` must appear in the CV text) | `backend/supabase/functions/mobile-ai-planner/index.ts`, backend tests | FR-040–043 |
| T4.2 | `/career-match`: CV picker, have/missing lists, suggestions, cached result | `src/app/career-match.tsx` | §5 C1 |
| T4.3 | Tailored summary through `/cv-improve` with job context | `src/app/cv-improve.tsx` | FR-041 |
| T4.4 | `/career-prep`: 8 questions with tips, Save to notes | `src/app/career-prep.tsx` | FR-042 |
| T4.5 | Actions on the application detail screen | `src/app/career/[id].tsx` | §6 |
| T4.6 | User redeploys `mobile-ai-planner`; device test | — | §12 |

## Phase 5 — Share and search

| ID | Task | Files | Spec |
|---|---|---|---|
| T5.1 | **D4:** choose a share-intent package; read the SDK 57 docs; `npx expo install`; config; open `/career-import` with the shared text | `app.json`, `src/app/_layout.tsx` | §5 A2 |
| T5.2 | **D3:** the user picks a provider and adds the key as a Supabase secret; record the terms (attribution, caching) | implementation.md | D3 |
| T5.3 | `mobile-job-search` function with normalising, 30-minute cache and rate limit | `backend/supabase/functions/mobile-job-search/index.ts`, backend tests | FR-060–062 |
| T5.4 | `/career-search` screen; Save to tracker goes through the review | `src/app/career-search.tsx` | §5 D |
| T5.5 | Browser test, device checks, APK | `tests/browser/career-jobs.spec.cjs` | §12 |

## Dependencies

- Phase 1 comes before everything else.
- Phases 2 and 3 can overlap once Phase 1 is done.
- Phase 4 needs Phase 1 (T1.5) and the 022 CV data.
- Part D (T5.2–T5.4) waits for D3. Share (T5.1) waits for D4.
- Every backend function needs the user to deploy it before device testing.
