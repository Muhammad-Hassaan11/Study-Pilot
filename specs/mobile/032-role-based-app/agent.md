# agent.md: how an AI agent (or engineer) should work on spec 032

This is for anyone building the role-based Kaivo app: sign-in, onboarding, and the Student / Teacher / Professional experiences.

## Read first, in this order

1. [requirements.md](requirements.md): what to build (REQ-AUTH, REQ-ONB, REQ-ROLE, REQ-TCH, REQ-PRO, REQ-LMS-ROLE, REQ-Q).
2. [design.md](design.md) and [previews/](previews/): what it looks like. Serve the previews over HTTP, because `file://` blocks the fonts.
3. [clarify.md](clarify.md): open questions. Use the recommended default unless a Decision is recorded.
4. [plan.md](plan.md): architecture and phases.
5. [tasks.md](tasks.md): the ordered task list. Work top to bottom and tick tasks off.
6. [implementation.md](implementation.md): code-level guidance.
7. Related specs: 027 (Profile & Settings), 028 (Overview), 030 (offline quiet UI), 031 (LMS).

## Project facts

- The app lives in `mobile/`. It uses Expo SDK 57, React Native, and Expo Router with typed routes. The React Compiler is on.
- New routes need `as never` on `router.push` until the typed routes are regenerated.
- Avoid `useMemo` with complex dependency arrays; use plain computations or IIFEs.
- Never call `Date.now()` during render. Use `usePlannerClock`.
- `android/` is generated (CNG) and git-ignored. After changing `app.json`, run `CI=1 npx expo prebuild -p android --no-install`.
- The backend is Supabase. The user runs `supabase db push`, function deploys and secrets themselves, unless they explicitly ask for one deploy.
- Theme tokens live in the theme provider (`useStudyTheme`), and the UI primitives are in `src/components/ui.tsx`.

## Rules

- **Never commit** unless the user asks. Never commit `backend/supabase/.temp/cli-latest`. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Never** put keys or secrets in the repo. OAuth client secrets belong in the Supabase dashboard only.
- **The role is layout, not permission.** LMS rights come from the LMS (REQ-LMS-ROLE-003).
- **Never delete user data** on a role change.
- **No real personal data** in fixtures, tests or previews.
- **Don't fabricate money figures**, statistics or counts. Hide a stat when there is no data.
- Keep red for real errors. Network problems follow spec 030 and stay quiet.
- Ask the user before tapping, typing or taking screenshots on their physical phone.

## Definition of done (for each task)

- [ ] It matches the requirement IDs listed in the task.
- [ ] `npx tsc --noEmit` is clean.
- [ ] `npx expo lint` shows only the 2 known errors (`offline-status.tsx`, `workout-detail.tsx`).
- [ ] `npm test` passes, and new logic has unit tests.
- [ ] It works with the screen reader, at 200% font size, and with Reduce motion on.
- [ ] Hidden-route and empty states are handled.
- [ ] Changed files are listed in the task's notes.

## Suggested agent workflow

1. Pick the next unchecked task in `tasks.md`, and check the tasks it depends on.
2. Read the files the task touches before editing them.
3. Write the test first for pure logic: the role config, the onboarding reducer, validators and the LMS role mapping.
4. Implement the smallest change that passes. Run the gates.
5. Update `tasks.md` (tick the box, add notes), and update `implementation.md` if the approach changed.
6. Report to the user in Roman Urdu: what changed, how it was verified, and what is next.

## Glossary

| Term | Meaning |
|---|---|
| Role | `student` \| `teacher` \| `professional`, stored on the profile |
| Hub | The role's main tab: Classroom, Teaching or Work |
| Role config | A single TypeScript object that maps a role to its tabs, More groups, Overview sections and visible routes |
| Ticket | The Overview "next thing" card, with a dark body and a gold stub |
| LMS course role | The role the LMS reports for this user in one course (teacher or student) |
