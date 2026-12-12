# 032 Role-based app: execution plan

This plan replaces the order in [tasks.md](tasks.md), which stays as the original list. It was checked against the code on 12 Dec 2026. The order shared with 031 is in [031 architecture](../031-lms-connect/architecture.md); the 031 demo comes first.

| Milestone | Tasks | Needs from the owner |
|---|---|---|
| **M1 (first milestone): three roles, still Google only** | 1–8 | Push one migration |
| **M2: Microsoft and email** | 9–11 | Auth settings, Entra app, email sender |
| **M3: meetings, follow-ups, conferences** | 12–14 | Push one migration |

M1 is complete and shippable without M2. Tasks 9–11 can be built and tested locally, but not verified live until the owner's setup exists.

## Rulings

### Data and roles
- **Role storage:** columns on `student_profiles`, saved through the existing `profile_details` object from 027. No new `save_profile_role` function and no new sync path. It keeps one revision and works offline already.
- **The migration name in the plan, `202612110001`, is taken** by 027's profile details. Use `202612120001` and later.
- **New or existing user** is stored in the database. The plan's in-memory `isNewProfile` forgets on restart and breaks AC-10. The migration marks existing rows as onboarded; new rows are not.
- **Onboarding answers** are kept on the phone after each step and saved to the account once at the end.
- **A role never grants data access.** No policy, function or Edge Function may read `role`.

### Navigation
- Tabs: Overview · hub · AI · second slot · More. The hub is fixed. The second slot stays customizable and defaults to Hisaab (Q-19).
- **Only hub-level screens are guarded:** Classroom, Exams and Clubs for students, Teaching for teachers, Work for professionals. Timetable, Courses, Deadlines, Notes and Focus are shared tools: the teacher timetable and the Work hub need them, although REQ-ROLE-003 hides them.
- A hidden screen always shows "This isn't part of your Kaivo setup". No silent redirect.
- Rooms are for every role (REQ-ROLE-003 and Q-22, not the plan or T-038).

### Where the documents disagree
| Topic | Use |
|---|---|
| Steps | 4 steps, then "All set" (not 1/5–5/5) |
| Interests | At least one before Finish; Skip is always there |
| Sign-in | Requirements layout: 112 pt icon, Microsoft wide, Google and Email side by side |
| Password | At least 8 characters, no letter/number rule |
| Screen reader on | No auto-advance; show Continue |
| Password reset | Same answer whether or not the account exists |
| App scheme | `studypilot://`, not `kaivo://` |
| Microsoft accounts | Work or school only (`organizations`), as REQ-AUTH-003 says, not `common` |
| `manager` in the LMS | No create rights |
| Secure session storage (REQ-AUTH-010) | Not true today: the session is in AsyncStorage. Not changed here; see Deferred |

### Access gate
- **Widen the one root function, `mobile_google_user(uuid)`, and keep its name.** Every check goes through it, so none can be missed. T-004's plan to rename and switch each caller risks locking people out.
- **Email must be verified before use.** Q-12's "soft" choice is rejected. In Supabase that means turning confirmation off, which marks every address as verified. Anyone could then sign up as someone else, and automatic linking could join that account to the real owner's.
- **Q-20 "no automatic linking" is not available:** Supabase links identities that share a verified email. That is safe only while every provider proves the address. Microsoft can send an address its tenant does not own, so the Entra app must send the `xms_edov` claim.
- **Order matters.** Supabase has email sign-up on by default. Widening the gate before checking the settings would open the app to anyone with the public key.
- The web app checks for a Google identity itself and stays Google only. It uses its own SQLite data and does not read `student_profiles`.

**Every caller of the gate**

| Caller | Where | After widening |
|---|---|---|
| `mobile_google_access()` | `202610110004` | Follows; name kept for old apps |
| `mobile_require_google()` | `202610110004` | Follows |
| Wrapped functions: profile, academics, planner, grading, study, rooms, collaboration, file read, overview rooms, controls | `202610110004` | Through `require` |
| `mutate_mobile_planner_v2`, `mobile_ai_client`, `mobile_offline_sync` | `…110008`, `…110009`, `202610130001`, `202612110001` | Through `require` |
| Notes, career, writing, room interactions, push registration, clubs, profile and club photos | `202610150001`–`202611030001` | Through `require` |
| `google_identity_required` policy on 5 tables | `202610110004` | Follows |
| `mobile_file_commit`, `mobile_transfer_google_check` | `202610110004` | Right: room members |
| `mobile_resolve_room_owner` | `202610110007` | Right |
| `mobile_ai_service` | `202610110009` | Right; daily limits become the abuse guard |
| Room and club live signals, push recipients | `202610310001`, `202610310002`, `202611020001` | Right: membership is still checked |
| Legacy claim (refuses Google users) and merge (refuses a Google source) | `202610110005` | Right: verified accounts are not legacy |
| `mobile_import_device` | `202610110006` | Right |
| `mobile-ai-planner`, `mobile-job-page`, `mobile-job-search` | Edge Functions | Follow; only their text says "Google" |
| `mobile-room-file`, `mobile-club-media` | Edge Functions | Reach data only through gated database calls |
| `mobile-profile-photo` (`upload-url`), `timetable-import` | Edge Functions | **Not gated today:** they accept any signed-in user. Both get the gate in Task 9. `timetable-import` has no daily limit by owner decision |
| Identity check and `mobile_google_access` call | `foundation/provider.tsx` | Changed in Task 10 |
| About 30 `kind === 'google'` checks | `mobile/src` | Changed in Task 10 |

## Global constraints (apply to every task)

- **Dates and times are chosen from dropdowns, never typed** (owner rule, whole app). Use `components/date-time-picker.tsx`.
- **No screen is built without an approved picture** (owner rule). If one is missing, stop and ask the controller for it. The look follows `specs/mobile/031-lms-connect/ui-guide.md`.

**Project setup**
- The app is in `mobile/`: Expo SDK 57, Expo Router with typed routes, React Compiler on. Read the installed version's docs or types before using an API.
- New routes need `as never` until the typed routes are regenerated.
- No new native packages.

**Code rules**
- Avoid `useMemo` with complex dependency arrays. Never call `Date.now()` during render; use `usePlannerClock`.
- Only theme tokens, and the primitives in `components/ui.tsx`. Labels, 44 pt targets, light and dark, 200% text, Reduce motion.
- Role differences live in `features/role/config.ts`. No `role === …` in screens.
- A role change never deletes data.
- Nothing invented: a section with no data is hidden. No real names in tests or fixtures.
- Network problems are never red (030 is on hold, but do not add work for it).

**Backend**
- Migrations are written and tested, **not pushed**. Never edit an existing migration file.
- Tests go in `backend/tests/*.test.mjs` (PGlite), not in `backend/supabase/tests`. Most of them load every migration.
- Functions set `search_path = ''` and revoke from `public, anon`.
- Say in the report what must be pushed, and that it must happen **before** the app ships.

**Gates and git**
- `npx tsc --noEmit` is clean; lint shows only the 2 known errors; `npm test` passes (369 tests plus those added by 031); `npm --prefix backend/tests test` passes after a backend change.
- No gradle build. **Do NOT commit.**

---

# Milestone 1: three roles (first milestone)

## Task 1: Role columns and saving (T-002, T-003, T-005)

**NEW `backend/supabase/migrations/202612120001_profile_role.sql`**
- Add to `student_profiles`: `role text` (`student`, `teacher`, `professional` or null), `role_context text` (up to 40), `interests text[] not null default '{}'` (up to 30), `onboarded_at timestamptz`.
- Set `onboarded_at = now()` on every existing row. Leave `role` null: that shows the one-time role sheet.
- Replace `restricted_save_student_profile` with the same signature. Keep the 027 rules and accept these extra keys in `profile_details`: `role`, `role_context`, `interests` (texts of 1–40), `onboarded` (only `true`, and it sets the time once). A missing key keeps its value. An invalid value raises `22023`. A role can be changed but not cleared.
- Nothing else changes. `save_student_profile` and `mobile_offline_sync` already pass `profile_details` on.

**Tests: `backend/tests/profile-role.test.mjs`**
- Old 5-argument calls and 027-only details still work and keep the role.
- Invalid values, a stale revision (`40001`), replay of the same operation.
- User A cannot read or change user B's row.
- Existing rows are onboarded with no role; a new row is not onboarded.
- Changing the role does not change what a user can read in planner, rooms or clubs.

## Task 2: Role in the app's profile and offline saving (T-006, T-007, T-008, T-014)

**Files:** `features/foundation/model.ts`, `features/foundation/provider.tsx`, `lib/offline/personal-domain.ts`, `lib/offline/sync-transport.ts`, `lib/offline/sync-domain.ts`.

- `Profile` gains `role`, `roleContext`, `interests` and `onboarded: boolean`. Extend `readProfileDetails`: missing role → null, missing interests → `[]`.
- **`onboarded` is true when the column or cached field is missing.** Otherwise an old cache or an unpushed migration sends every user to onboarding.
- `loadOfflineOwner` parses the cache without `readProfileDetails`; pass it through so old caches get defaults.
- Add `saveRole({role, roleContext?, interests?, name?, onboarded?})` to the provider, through the existing `persist`. The online web path sends the same details.
- Send only the keys the queued change contains, as 027 does, so an old queued edit never clears a role.
- **Fix an existing gap:** `targetUnchanged` for `profile` compares only name, university, timezone and appearance. Add degree, semester, bio and the role fields. Today a change made on another device can be overwritten without a conflict.
- Do not change `Account.kind` here.

**Tests:** extend `foundation.test.ts` and `offline-sync.test.ts`: old cache, old queued change, offline role change and replay, conflict on a role changed elsewhere.

## Task 3: Role configuration, tabs and More (T-010, T-011, T-013, T-036, T-037, T-038, T-039, T-042)

**NEW `features/role/config.ts`** (pure) and **`features/role/use-role.ts`**
- `roleConfigs[role]`: label, `hub` {id, title, icon, href}, `moreGroups`, `overviewSections`, `shortcuts` (choices for the second slot), `guarded` screens, `lms` (true for student and teacher), contexts and interest boxes with the exact options from REQ-ONB-004 and 005.
- `useRole()` → `{role, chosen, config, needsPrompt}`. Null means student. No new provider.
- Include only rows whose screen exists.

**Tabs**
- `BottomTabs`: slot 2 is the hub. Slot 4 is the user's saved second shortcut if the role allows it, otherwise Hisaab. Change the default shortcuts accordingly; never delete the saved preference.
- Customize Navigation edits the second slot only. Update the "Bottom tabs" line in Settings.
- `TabName` gains `Classroom`, `Teaching` and `Work`. Classroom's own screen selects the Classroom tab.

**More:** `workspace.tsx` renders `config.moreGroups`. The student's list stays as it is, without the Study group (now a tab). Interests move matching groups up and never remove one.

**LMS entry (031):** the Settings row follows `config.lms`.

**Tests: `role-config.test.ts`:** five tabs per role; no Classroom, Exams or Clubs row for the others; every href is a registered route; an unknown or null role gives student.

**Acceptance:** for a student, only the two tab slots and the missing Study group differ from today.

## Task 4: Role switch, hidden screens and the one-time sheet (T-034, T-035, T-040, T-041)

- NEW `features/role/gate.tsx`: `RoleGate` around Classroom, Exams, exam import, the Clubs screens, Teaching and Work. It shows "This isn't part of your Kaivo setup", with Switch role and Go home. It renders nothing while the profile loads.
- Settings: a row "I'm a…" opens a sheet with the three roles and the context, then confirms. Text: "This changes your layout only. Nothing is deleted, and your LMS decides what you can do in courses."
- After a change, `router.replace('/overview')`.
- Existing user with no role: one dismissible sheet on the Overview (REQ-ROLE-006). Dismissing saves `student`. Also keep a local "seen" key, so it does not return while offline.
- Legacy users who finish `/migration` see the same sheet.
- Reminders of hidden features keep following their switches in Settings. Say so in the confirmation.

**Tests:** when the sheet shows (null role, seen key, not onboarded, cached profile). **Acceptance:** Student → Professional → Student keeps all data; a club link opened as a professional shows the calm screen.

## Task 5: Teaching and Work hubs from existing features (T-050 and T-058, reduced)

Both work from day one, with no new storage.

- **NEW `src/app/teaching.tsx`:** next class (reuse `NextClassCard`), tiles for Timetable, My classes (`/courses`), Deadlines, Rooms, Notes, and the LMS row. "My classes" lists courses with day, time and room. Empty state: "Add your teaching timetable", with Import photo and Add slot.
- **NEW `src/app/work.tsx`:** today's tasks with inline check-off, then tiles for Tasks, Focus, Rooms and Career. **Tasks are the planner's existing `Task` deadlines without a course.** No `work_tasks` table. Empty state: "Add your first task".
- Register both. Wrap them in `RoleGate`.
- Do not show tiles for things that do not exist yet (QR attendance, office hours, announce, contacts, projects). No "coming soon".
- In the class and deadline editors, the role config supplies a few labels ("teaching slot"). The student's text does not change.

**Acceptance:** a teacher can import a timetable photo, and a professional can add a task with a reminder, without seeing student wording on these screens.

## Task 6: Role Overviews (T-060, T-061, T-064 part, T-065)

- `overview.tsx` renders `config.overviewSections`. Student sections move without any visual change.
- **Teacher:** role chip and greeting; the ticket labelled "YOU TEACH NEXT"; Keep an eye on without the exam tile; Later this week; Ask Kaivo; Achievements; Your life.
- **Professional:** role chip and greeting; today's tasks; Later this week; Ask Kaivo; Achievements; Your life. No class ticket.
- Leave out the number of students, "QR attend" and "Join": there is no data for them yet.
- "Classroom ›" links become the role's hub.
- Interests reorder only the sections after the main card.

**Tests:** section lists per role. **Acceptance:** compare student screenshots before and after in light and dark.

## Task 7: Onboarding (T-025 to T-033)

- NEW `features/onboarding/model.ts` (pure): draft, reducer, next step, resume step, skip, final values. Changing the role clears the context and its feature boxes.
- NEW `app/onboarding/_layout.tsx`, `name.tsx`, `role.tsx`, `context.tsx`, `interests.tsx`, `done.tsx`. Follow [design.md](design.md) section 4 and the rulings above.
- Keep the draft in `studypilot.onboarding.v1.<owner>`; sign-out already clears that name. Resume from it (AC-10).
- Show onboarding only for a server-checked profile (`cached === false`) with `onboarded` false. Offline or uncertain means Overview.
- Name: prefill from the sign-in account. No username field (Q-03). Photo: reuse `profile/photos.ts`; a failed upload never blocks.
- Finish and Skip save once: name, role (default student), context, interests and `onboarded`. On a conflict, reload and retry once. Keep the draft until the save succeeds.
- Skipping with an empty name is allowed; the Overview already handles it.
- Auto-advance after 250 ms; clear the timer on unmount. With a screen reader on, show Continue.

**Tests: `onboarding.test.ts`:** every transition, skip at each step, resume, role change, and the onboarding rule above.

## Task 8: New sign-in screen (T-012 reduced, T-019, T-020, T-021)

- NEW `app/sign-in.tsx`, as REQ-AUTH-001 and 002. `index.tsx` only redirects: loading → nothing, account → onboarding or Overview, legacy → `/migration`, otherwise `/sign-in`.
- Two build flags in `lib/flags.ts` and `.env.example`: `EXPO_PUBLIC_AUTH_MICROSOFT` and `EXPO_PUBLIC_AUTH_EMAIL`, both off. While off, the button is not drawn and Google is the wide primary button. No other flags.
- Signing-in state with the provider's name. Cancelling returns quietly.
- Offline: one neutral line, "You're offline. Connect to sign in." Not red.
- Terms and Privacy: link only to pages that exist. If there are none, leave the line out and report it.
- Keep the pending room invite working after sign-in, including through onboarding.

**Acceptance:** Google sign-in, cancel, restart, sign-out and the legacy path behave as before. **End of Milestone 1.**

---

# Milestone 2: Microsoft and email

## Task 9: Access gate (T-001, T-004)

**NEW `backend/supabase/migrations/202612120002_account_gate.sql`**, in its own file so M1 can ship without it.
- Replace the body of `mobile_google_user(uuid)`. True only if the user is not anonymous and has an identity with provider `google` or `azure`, or provider `email` **and** `email_confirmed_at` is set. Keep the name; explain it in a comment.
- Change nothing else in the gate. Replace "Google sign-in required" texts in the three Edge Functions with "Sign in to continue."
- **Close the two ungated functions.** `timetable-import` and `mobile-profile-photo` also require `mobile_google_access()`. Do **not** add a daily scan limit to `timetable-import`: the owner removed it on purpose (confirmed 2026-12-12).
- Check the caller table above against the code. Report any other finding; do not fix it silently.

**Test setup:** the stub `auth.users` table in the backend tests has no `email_confirmed_at` or `is_anonymous`. Add both to every test that loads all migrations, or this migration fails to load there.

**Tests: `backend/tests/account-gate.test.mjs`:** Google, Microsoft and confirmed email pass; unconfirmed email, anonymous, no identity and an unknown provider fail. Repeat for one profile save, planner sync, room, club, push recipient and AI call. Cross-user access stays denied.

**Owner checklist, before pushing** (the push itself is the owner's)
1. Authentication → Email: "Confirm email" is **on**. If email is not launching yet, turn the email provider off.
2. Anonymous sign-in is off, unless the legacy flow still needs it.
3. Microsoft: Entra app with the optional `xms_edov` claim, tenant `organizations`.
4. Email: own SMTP sender. The built-in one is for testing only.
5. The updated Edge Functions are deployed first.
6. CAPTCHA and sign-up limits are on. Email accounts are free to create, and each one gets an AI allowance.

## Task 10: Accounts from any provider (T-009, T-016, T-017)

- `Account.kind` becomes `'device' | 'anonymous' | 'cloud'`, plus `provider?: 'google' | 'azure' | 'email'`. **Rename `'google'` to `'cloud'` instead of adding two more kinds.** The compiler then reports every old check. Adding kinds would compile and silently lock people out of Hisaab, Journal, Wellness and the rest.
- The identity check accepts the same identities as Task 9. Only an anonymous user becomes "legacy".
- `signInWith('google' | 'azure')` shares the current browser flow, with scopes `email openid profile` for Microsoft. `google()` stays for migration and room invites.
- Put the accepted-identity rule and provider choice in `model.ts`, with tests.
- Change "Google" wording where it is now wrong: Profile, Account, Hisaab, AI controls, callback.
- A tenant that blocks Kaivo: "Your organisation hasn't allowed Kaivo yet. Use Google instead."

**Acceptance:** Google users notice nothing. With flags off, no new way in exists.

## Task 11: Email sign-in (T-018, T-022, T-023, T-024)

- NEW `app/sign-in-email.tsx` and `features/foundation/auth-validation.ts` (with `auth-email.test.ts`).
- **Use a 6-digit code, not a link,** for confirmation and password reset (`verifyOtp`). Links open only on the phone that asked, and mail scanners can use them up. The callback screen does not change. The owner adds the code to the two email templates.
- Create account → "Enter the code we sent to …" → signed in → onboarding. Reset → code → new password → signed in. Include Resend with a wait, and "Use a different email".
- Do not reveal whether an address is registered. The code screen always offers "Already have an account? Sign in". This replaces the "already exists" message in REQ-AUTH-008.
- Errors as in REQ-AUTH-008 and [implementation.md](implementation.md) 4.3. Never log or store a password or code. Clear the fields on leaving.
- The name goes to the onboarding draft.
- `config.toml`: confirmation on, minimum length 8, for local use.

**Live check, when the owner's setup exists:** new account, wrong code, reset, and the same verified address through Google and email. Until then report it as **unverified**, and keep the flags off.

---

# Milestone 3: meetings, follow-ups, conferences

## Task 12: One "work" document (T-044, T-045, T-054, T-055, T-046 part)

One document per user through the existing sync engine, instead of four tables and four sync paths.

- NEW `backend/supabase/migrations/202612120003_mobile_work.sql`: table `mobile_work(owner, document, updated_at)` like `mobile_planner`; owner can only read; all writes through `mutate_mobile_work(change)`, gated and locked like the planner. Add `work` to `mobile_offline_sync`, keeping the rest of its current text.
- Records: `meeting`, `followUp`, `conference`. Changes: save and **delete**. Limits: 1000 records, 16 KB per change, checked lengths, only `https` links.
- Meeting: title, start, length, timezone, place, link, people (text), agenda, notes, weekly or once, kind `meeting` or `office-hours`, action items. Follow-up: person, topic, next date, done. Conference: name, link, place, paper title, status, and four deadlines with their timezone, including AoE.
- NEW `features/work/model.ts` (pure, same rules) and `provider.tsx`. Add `work` to `syncDomains` and every exhaustive switch.
- **Push this migration before the app ships.** Sync pulls every domain in one run; a missing table would stop sync for all users.

**Tests:** model, offline replay, conflict, delete, and database access between two users.

## Task 13: Meetings (T-046, T-047, T-048, T-062, T-064 part)

- NEW `app/meetings.tsx` and `app/meeting-editor.tsx`. Office hours are weekly meetings with their own label; there is no booking.
- An action item marked "me" offers "Add to my tasks", which creates a planner task once.
- "Join ›" opens a saved `https` link and shows its host.
- Reminders use the existing scheduler with their own id prefix and a Settings switch.
- Add tiles to both hubs; "Today" on the teacher Overview; the "Next meeting" ticket on the professional Overview.

**Tests:** weekly repeats across a clock change, today's list, reminders.

## Task 14: Follow-ups, conferences and release checks (T-049, T-057, T-063, T-064, T-071 to T-076)

- NEW `app/follow-ups.tsx` and `app/conferences.tsx` with editors. Kaivo never contacts anyone. Conference deadlines show the user's time and the original zone.
- Overview: next conference deadline (teacher), follow-ups waiting (professional).
- Checks: three roles × light and dark × online and offline start; role switch; upgrade from the current build; TalkBack; 200% text; Reduce motion. Microsoft and email only if live. Remove `as never` casts.
- Report what was checked on a real phone and what was not.

---

# What happens to the original 76 tasks

| Original | Result |
|---|---|
| T-001 to T-011, T-013, T-014 | Kept, merged into Tasks 1–3, 9 and 10 |
| T-012 | Reduced to two flags |
| T-015 | Owner's setup (Task 9 checklist) |
| T-016 to T-042 | Kept, merged into Tasks 3, 4, 7, 8, 10, 11 |
| T-044 to T-050, T-054, T-055, T-057, T-058, T-060 to T-065 | Kept, reduced, in Tasks 5, 6, 12–14 |
| T-071 to T-076 | Merged into Task 14 |
| T-056 tasks and projects | **Dropped** as a new module: planner tasks cover it. Projects and priority deferred |
| T-043 role in AI prompts | **Deferred**: no requirement needs it |
| T-051 section and student count | **Deferred**: needs a planner change in the app and in SQL |
| T-052 QR attendance | **Deferred**: needs a server session, a class roster, a camera scanner and a design against shared codes |
| T-053 reimbursements, T-059 invoices | **Deferred**: Hisaab is stored only on the phone, encrypted and unsynced. Decide that first for business records |
| T-066 to T-070 LMS roles | **Blocked** on SHU web services. The 031 demo shows the idea |

No task is already done. What 027–029 provide: profile details saving (027), photo upload, and Overview sections already split into components (028), which make Tasks 1, 2, 6 and 7 smaller.

Also deferred: office-hour booking, Announce, Contacts, calendar integration, certificates with reminders, several roles per person, and moving the sign-in session to secure storage. That last one is a security improvement for all users and should get its own small spec.
