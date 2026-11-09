# AGENTS.md — Career Tracker: Jobs, Matching and Progress

Instructions for any agent building this feature. Read this file first, then:
- [spec.md](spec.md) — what to build and why;
- [plan.md](plan.md) — how;
- [tasks.md](tasks.md) — the task list;
- [implementation.md](implementation.md) — the checklist.

Also read the existing Career code (`src/app/career*.tsx`, `src/features/career/`) and [022 CV Templates](../022-cv-templates/spec.md).

## Mission

Help students turn jobs they find anywhere into tracked applications in seconds, see their progress, follow up on time, and prepare honestly with their own CV. Do this without breaking any job board's terms.

## Hard constraints

- **No Indeed or LinkedIn API calls, scraping or page fetching** (spec D1, FR-002). Students paste or share text instead. An "Open Indeed search" link to Indeed's normal website is allowed.
- **Expo SDK 57 / React Native 0.86.** Read the versioned Expo docs before using any Expo API (`expo-clipboard`, `expo-notifications`, `expo-linking`). Install packages with `npx expo install` only. A share-intent package (D4) needs the user's approval and a new APK.
- **Backend:**
  - Edge Functions and migrations are written and tested here, but **the user deploys them and runs `npx supabase db push`**. Never deploy or push.
  - Keys live in Supabase secrets, never in the app or the repo.
  - The Firebase service account key and any `.env` secrets must never be committed or copied into the project.
- **Pure logic first.** `jobs.ts`, `progress.ts` and `match.ts` import no React, React Native or Expo, take `now` as a parameter, and are covered by `node --test`.
- **Gates before "done":** from `mobile/`, run `npx tsc --noEmit`, `npx expo lint` (only the 2 existing errors are allowed) and `npm test`. For backend changes, also run the backend tests.
- **Phase order:** follow plan.md §9. Part D waits for D3 and share waits for D4. Ask; do not assume.

## Product guardrails

1. **Review before save.** AI-filled data is always shown on the review screen with a "Filled by AI — check" label. Nothing is saved silently.
2. **Never invent.** Extraction leaves unknown fields empty. CV match keeps only skills that appear in the CV. Suggestions are questions, never claims.
3. **The CV is the student's.** Matching never edits a CV. Changes go through the 022 review flow, with the original kept and new facts confirmed.
4. **Privacy:**
   - Job text goes to AI without student data.
   - CV text for matching leaves out the email, phone, links and photo.
   - Notifications never show salary or notes.
   - Logs never include job or CV content.
5. **Safe fetching:** `mobile-job-page` is https only, refuses private networks on every redirect, and is size-, time- and rate-limited.
6. **Honest numbers:** progress and response rate are labelled as the student's own records and computed from saved data only.
7. **Applying happens elsewhere.** StudyPilot links to the original posting and never claims to submit applications.
8. **Colour is never the only signal** on the board, nudges or match lists. Use words and icons too.

## Code conventions

- Match the surrounding Career code style. Use the shared components (`Screen`, `Txt`, `Touch`, `Button`, `Notice`, `Dialog`, `Card`), `useStudyTheme()` colours, and no hex colours in screens.
- AI calls go through `aiRequest` in `features/ai/client.ts` and new actions in `mobile-ai-planner`, using the existing Groq and JSON-schema pattern.
- Saving goes through the Career provider's `save()`, so activity, reminders and sync keep working.
- Tests: `mobile/tests/career-*.test.ts`, `backend/tests/*.test.mjs`, `mobile/tests/browser/career-jobs.spec.cjs`.

## Workflow per task

1. Read the task and its spec sections.
2. Read the files you will change.
3. Write or extend the test first for logic.
4. Make the smallest change that meets the **Accept** check.
5. Run the gates.
6. Tick the box in implementation.md and add a one-line evidence note.
7. For UI, take light and dark screenshots and save them to `specs/mobile/023-career-jobs/evidence/`.

## Do not

- Do not commit, push, deploy or build a store release unless the user asks.
- Do not tap or type on the user's phone through adb without asking first.
- Do not remove the auto-generated `AGENTS.md` block at the repo root.
- Do not commit `backend/supabase/.temp/cli-latest` or any key file.
- When asked to commit, use this trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
