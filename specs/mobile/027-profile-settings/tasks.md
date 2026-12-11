# 027 Profile & Settings: tasks

These tasks implement [requirements.md](requirements.md). The layout follows [design.md](design.md) and the previews in `previews/`.

## Global constraints (apply to every task)

**Project setup**
- The app is in `mobile/`: Expo SDK 57, Expo Router with typed routes, React Compiler on.
- New routes need `as never` on push until the typed routes are regenerated.

**Code rules**
- Avoid `useMemo` with complex dependency arrays; use plain computations or IIFEs. Never call `Date.now()` during render; use `usePlannerClock`.
- Use only theme tokens through `useStudyTheme()`, and the primitives in `src/components/ui.tsx` (Screen, Card, Row, Touch, Txt, Button, Field, Dialog, Notice, Avatar, PageHeader).
- Every control has an accessible label and a touch target of at least 44 pt. Support the light and dark themes and large text.

**Behaviour that must not change**
- Do not change the behaviour of sign-out, deletion, sync or the profile photo.
- Every setting that exists today must still be reachable.

**Data and privacy**
- No invented numbers. A feature that has never been used shows 0.
- Privacy: no money amounts per entry, no journal text, no workout details, and no other people's data.
- **No streak achievements.** The owner decided against streaks. This overrides the example "7-day focus streak" in REQ-PRO-007.

**Gates and git**
- `npx tsc --noEmit` is clean.
- `npx expo lint` shows only 2 known errors (in `offline-status.tsx` and `workout-detail.tsx`).
- `npm test` passes. The baseline is 266 tests.
- **Do NOT commit.** The owner commits manually.
- Backend migrations go in `backend/supabase/migrations/` and are NOT pushed. The owner runs `supabase db push`.

## Task 1: Profile fields: degree, semester, bio (REQ-PRO-003)

**What to add**
- Add the optional fields `degree` (at most 80 characters), `semester` (an integer from 1 to 12, or null) and `bio` (at most 80 characters) to the profile.
- Touch every layer:
  - the model type and `validateProfile` (`mobile/src/features/foundation/model.ts`)
  - the provider, its save and its cache (`features/foundation/provider.tsx`, and the offline path `src/lib/offline/personal-domain.ts` if profiles pass through it)
  - a NEW Supabase migration that adds nullable columns to `public.student_profiles` and updates the `save_student_profile` RPC to accept and store them
- Keep the RPC backwards compatible: older clients that don't send the new fields must still work, and an omitted field must not wipe the stored value.

**Validation**
- Each field is trimmed.
- An empty string is saved as null.
- An over-length value gives the error "Keep it under 80 characters."
- A semester outside 1–12 gives "Semester must be 1–12."

**Tests:** unit tests for the validation and draft normalisation.

## Task 2: Achievements engine (REQ-PRO-007/008; shared with spec 028)

**Module**
- Create `mobile/src/features/achievements/model.ts` with pure badge definitions:
  `{id, name, icon, description, target, progress(data):number}`
  plus `evaluate(data, unlockedMap) → {unlocked[], next}`.
- Badges, using only data that really exists (check each provider):
  - First CV
  - First 5 km run (a single activity of at least 5 km)
  - Joined a club
  - First exam added
  - Deadline hero (8 deadlines done before they were due)
  - First interview (a career application at Interview stage)
- Drop any badge whose data does not exist, and list what was dropped in the report.
- No streak badges.

**Persistence and hook**
- Unlock times are persisted per account in AsyncStorage under `kaivo.achievements.v1.<owner>`.
- Once a badge is unlocked, it stays unlocked.
- Add a hook `useAchievements()` in `features/achievements/provider.tsx` (or a plain hook file) that reads the existing providers and returns `{earned, next}`.

**Tests:** each rule has unit tests, including edge cases.

## Task 3: "Kaivo AI can use" preferences (REQ-PRO-010/011)

- Create `mobile/src/features/ai/usage-preferences.ts` (pure parse and defaults, plus tests) and a hook `useAiUsage()`. Preferences are stored per account in AsyncStorage under `kaivo.ai-usage.v1.<owner>`.
- Keys and defaults:
  - `classes`: on
  - `hisaab`: on
  - `wellness`: on
  - `career`: on
  - `journal`: **off**
- Corrupt storage falls back to the defaults and does not crash.
- The AI does not read these preferences yet. That is expected per REQ-PRO-011.

## Task 4: Per-feature notification switches (REQ-SET-005, AC-03)

**Switches**
- Add five per-feature switches: `classes`, `deadlines` (deadlines and exams), `hisaabEvening`, `workout` and `clubs` (clubs and rooms). All default to on.
- Store them with the existing notification preferences in `features/rooms/notification-model.ts` (an optional field, so the parser stays backwards compatible), or in a sibling store. Pick the cleanest option and justify it in the report.

**Wiring into the schedulers**
- Find every local-notification scheduler for these features (grep `scheduleNotificationAsync` and the reminder platforms: planner, study, hisaab, wellness or workout, clubs, rooms).
- When a switch is off:
  - cancel that feature's pending notifications
  - schedule no new ones
- When it is turned back on, schedule them again.
- Do not change each reminder's own settings.

**Tests:** unit tests for the gating logic, which should be pure where possible.

## Task 5: Profile screen redesign (REQ-PRO-001..013)

Rewrite `mobile/src/app/profile.tsx` to match `previews/profile.png` and design.md.

**Header**
- A round photo with an edit badge; tapping it opens the existing photo dialog, unchanged.
- The name.
- "Degree · Semester N", showing each part only if it is set.
- The bio.
- A gear icon at the top right that opens `/settings`.

**Edit profile sheet**
- The existing fields, plus degree, semester (a 1–12 picker) and bio.
- Keep the existing validation, the unsaved-changes warning, and the save and reload messages.
- Settings must be able to open this sheet directly with a route param (for example `/profile?edit=1`).

**This week**
- A 2×2 grid of four cards:
  - classes this week → Timetable
  - focus time this week → Focus
  - active days as n/goal → Wellness
  - active applications → Career
- Each count is computed from the existing providers, with a placeholder while loading.

**Achievements**
- A horizontal row of the earned badges, from Task 2.
- When nothing is earned, show "Your achievements will appear here."

**My spaces**
- Clubs, with a role badge (OWNER, ADMIN or MEMBER).
- Project rooms, with the member count.
- "My CV · N CVs".
- Hide a group when it is empty.

**Kaivo AI can use**
- The switches from Task 3, with the note line from REQ-PRO-011.
- `/profile?section=ai` scrolls to this section.

## Task 6: Settings screen redesign (REQ-SET-001..011)

Rewrite `mobile/src/app/settings.tsx` to match `previews/settings.png`.

**Account card**
- Photo, name and email.
- A sync line ("Synced N min ago", "Waiting to sync" or "Offline", taken from the existing sync state). Tapping it opens `/sync-status`.
- "Edit profile ›" opens `/profile?edit=1`.

**Sections, in this order:**

1. **Appearance**
   - Theme as a segmented control: System / Light / Dark.
   - Five accent colour dots.
   - Text size: Default / Large.
2. **Notifications**
   - Device notifications status, which opens `/notification-settings`.
   - The default reminder offset.
   - The five switches from Task 4.
3. **Study**
   - The study timezone, which opens the picker or profile.
   - Bottom tabs: the current tab names, which open `/customize-navigation`.
4. **Kaivo AI**
   - Spoken replies: the same setting as the AI screen's toggle; find it and reuse its single source of truth.
   - "What Kaivo AI can use ›", which opens `/profile?section=ai`.
5. **Privacy & data**
   - Sync status.
   - Where your data lives (`/account`).
   - Delete account in red, keeping the existing flow.

**Bottom of the screen**
- A full-width outline Sign out button that keeps the existing behaviour, including the unsynced-changes warning. Find the current sign-out entry point.
- A version line, "Kaivo <version>", read from expo-constants.
