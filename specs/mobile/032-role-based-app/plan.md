# 032 Role-based app: technical plan

Status: draft, 11 Dec 2026. Related specs: [027 profile settings](../027-profile-settings/requirements.md), [028 overview redesign](../028-overview-redesign/), [031 LMS connect](../031-lms-connect/requirements.md).

## 1. Goal

Kaivo serves three kinds of people: **Student**, **Teacher / Lecturer** and **Working professional**. The role chosen in onboarding changes the app's layout:

- the bottom tabs
- the hub screen (Classroom, Teaching or Work)
- the More menu
- the Overview sections

The role is **never** a permission. LMS capabilities come only from Moodle course roles (031). Server-side data access stays owner-scoped through RLS, whatever the role.

This spec also replaces the Google-only welcome screen with a minimal sign-in screen (Microsoft, Google, Email) and adds a full-screen onboarding flow.

## 2. Current state (what exists today)

| Concern | Where | Notes |
|---|---|---|
| Welcome / sign-in | `mobile/src/app/index.tsx` | Google only, via `useFoundation().google()`. Redirects to `/overview` when an account exists and to `/migration` for legacy users. |
| OAuth return | `mobile/src/app/auth/callback.tsx`, `mobile/src/app/+native-intent.tsx` | Handles the Supabase redirect. |
| Auth + profile state | `mobile/src/features/foundation/provider.tsx` | `FoundationProvider` publishes `{account, profile, loading, error, cached}`. It loads `student_profiles` and creates the row on first sign-in. It caches the verified profile per owner in AsyncStorage and saves through the `save_student_profile` RPC, or the offline queue (`profileDocument`, `ProfileChange` in `mobile/src/lib/offline/personal-domain.ts`). |
| Google-only gate | provider.tsx (`identities.some(provider==='google')`, line ~128) + `rpc('mobile_google_access')` | Backed by `public.mobile_google_user()` in `backend/supabase/migrations/202610110004_mobile_access.sql`. **Any non-Google identity is treated as a legacy anonymous user today.** This must change for Azure and email. |
| Types | `mobile/src/features/foundation/model.ts` | `Profile`, `Account { kind: 'device'\|'anonymous'\|'google' }`, `validateProfile`, `destinations`. |
| Profile table | `backend/supabase/migrations/202610070001_foundation.sql` | `public.student_profiles` (id, display_name, university, study_timezone, appearance, revision, updated_at) with owner-only RLS for select/insert/update. The `save_student_profile` RPC uses optimistic `revision` checks. |
| Photos | `mobile/src/features/profile/photos.ts`, `202611030001_photos.sql` | Avatar upload already exists. Onboarding step 1 reuses it. |
| Bottom tabs | `BottomTabs` in `mobile/src/components/ui.tsx` | Tabs are Overview · custom slot 1 · AI · custom slot 2 · More. The slots come from `useNavigationPreferences()`. `TabName` is a hard-coded union. |
| Tab shortcuts | `mobile/src/features/navigation/preferences.tsx` | `shortcutIds`, `shortcuts`, `defaultShortcuts=['courses','focus']`, persisted under `studypilot.navigation.v1.<owner>`. Edited in `mobile/src/app/customize-navigation.tsx`. |
| More menu | `mobile/src/app/workspace.tsx` | A static `groups` array (Journal, Wellness, Money, Together, Career, Preferences). |
| Student hub | `mobile/src/app/classroom.tsx` | Courses, timetable, deadlines, exams, notes, focus. |
| Overview | `mobile/src/app/overview.tsx` | Student-only sections (028). |
| Settings / profile | `mobile/src/app/settings.tsx`, `profile.tsx`, `account.tsx` | |
| Routes | `mobile/src/app/_layout.tsx` | One `Stack`, with every screen declared explicitly. |
| Clock | `mobile/src/features/planner/clock.ts` (`usePlannerClock`) | Must be used instead of `Date.now()` in render. |

## 3. Architecture

### 3.1 Where the role lives

1. **Source of truth:** new columns on `public.student_profiles`:
   - `role text check (role in ('student','teacher','professional'))`, nullable. Null means "not chosen yet".
   - `role_context text`, nullable. Examples: `university`, `college`, `school`, `online`, `tech`, `design`, `business`, `finance`, `healthcare`, `freelance`, `online_tutoring`.
   - `interests text[] not null default '{}'`, capped at 30 items of 40 chars each.
   - `onboarded_at timestamptz`, nullable.

   The table name stays `student_profiles`. Renaming it would touch web, offline sync and every RPC. A comment documents that it now holds every role.
2. **Local cache:** the existing verified-profile cache in `FoundationProvider` already stores the whole `Profile`. Adding `role`, `roleContext`, `interests` and `onboardedAt` to `Profile` lets the role survive a cold offline start. No separate store is needed.
3. **Offline writes:** the role is saved through the same `ProfileChange` path. `personal-domain.ts` validation must accept the new fields, and old queued changes without them must still apply.
4. **Read API:** a `useRole()` hook (NEW: `mobile/src/features/role/provider.tsx`) derives everything from `useFoundation().profile`:
   - `role`, which defaults to `'student'` when null
   - `needsRolePrompt`
   - `config`, the role config object
   - `setRole()`

### 3.2 Role registry (single config object)

NEW `mobile/src/features/role/config.ts` exports `roleConfigs: Record<Role, RoleConfig>`. Each entry describes:

- `hub`: route, title and icon. Classroom is `/classroom`, Teaching is NEW `/teaching`, Work is NEW `/work`.
- `tabs`: fixed tab list. Overview · Hub · AI · Hisaab · More.
- `moreGroups`: the More menu groups for the role, replacing the static array in `workspace.tsx`.
- `overviewSections`: ordered section ids rendered by `overview.tsx`.
- `shortcuts`: which `ShortcutId`s are allowed in customize-navigation.
- `routes`: an allow-list of hub-only routes, used for soft guards.
- `copy`: labels such as "Classroom" vs "Teaching" and empty-state copy.

Tabs, More, Overview and the route guard all read this one object, so there are no `if (role === …)` checks scattered through screens.

### 3.3 Navigation

- `BottomTabs` reads `useRole().config.tabs`. `TabName` becomes `string`, or a union derived from the config.
- **Custom tab slots:** the product decision fixes tab 2 to the hub and tab 4 to Hisaab. This replaces the per-user custom slots for now. `customize-navigation.tsx` stays reachable but is hidden behind the `roleTabs` flag until product confirms (see open questions). The `NavigationPreferences` storage is kept, not deleted, so turning the flag off restores old behaviour.
- `workspace.tsx` maps over `config.moreGroups`.
- **Soft route guard:** a student opening `/teaching` (from a deep link, say) sees a calm "This space is for teachers. Change role in Settings." screen. A teacher opening `/classroom` is redirected to `/teaching`. This is layout only, not security.
- `index.tsx` routing order:
  1. no account → sign-in
  2. legacy → `/migration`
  3. account with `onboarded_at` null and new user → `/onboarding/name`
  4. otherwise → `/overview`

### 3.4 Sign-in and auth

- NEW `app/sign-in.tsx`, the E-minimal screen. `index.tsx` becomes a thin router that redirects to it.
- NEW `app/sign-in-email.tsx`: tabs Sign in / Create account, plus a forgot-password link.
- **Providers:**
  - Supabase `azure` (Microsoft Entra, `scopes: 'email openid profile'`, tenant `common` or the SHU tenant)
  - `google` (existing)
  - email/password (`signInWithPassword`, `signUp`, `resetPasswordForEmail`)

  All three go through `auth/callback.tsx`. Email confirmation links use the same deep link.
- `FoundationProvider` gets a generic `signIn(provider)` plus `signInWithEmail`, `signUpWithEmail` and `resetPassword`. `google()` stays as a wrapper for compatibility (it is used by migration and link flows).
- `Account.kind` widens to `'google' | 'azure' | 'email'`, together with the existing `device` and `anonymous`. The existing `kind:'google'` checks, such as `setOfflineOwner` (`next.account?.kind==='google'`), become `isFullAccount(kind)`.
- **Server gate:** add `public.mobile_account_access()`, which accepts identities `google`, `azure` and `email` (email must be confirmed: `email_confirmed_at is not null`). Keep `mobile_google_access()` as a wrapper that calls it, for old clients. Search `backend/supabase` for every other `mobile_google_user(` caller (RLS policies and functions) and switch each to `mobile_account_user(`. **This is the riskiest change: missing one caller locks Microsoft and email users out of a feature.**
- Anonymous and legacy-device flows (`/migration`) are unchanged.

### 3.5 Onboarding

NEW route group `app/onboarding/`:

| Route | Step |
|---|---|
| `_layout.tsx` | Stack, no gestures back past step 1, shared progress bar + Skip |
| `name.tsx` | 1. Name + optional photo (reuses `profile/photos.ts`) |
| `role.tsx` | 2. Role, auto-advance on tap |
| `context.tsx` | 3. Role-specific context, auto-advance on tap |
| `interests.tsx` | 4. Tick boxes: role feature boxes + shared topic chips |
| `done.tsx` | 5. All set → `/overview` |

- The draft lives in a small `OnboardingDraftContext` (NEW `features/onboarding/draft.tsx`). It is committed **once** at the end, or on Skip, via `saveProfile`, with `onboarded_at = now()`. The single write avoids revision conflicts between steps.
- **Skip:** writes what has been collected. If no role was picked, it writes `role='student'`. It always sets `onboarded_at` so onboarding does not reappear.
- **Who sees onboarding:** only accounts whose profile row was **created in this sign-in**. `FoundationProvider` already knows this in the branch that upserts the missing row, and exposes `isNewProfile`. Existing users (row exists, `onboarded_at` null) skip onboarding and get the one-time role prompt instead (3.6).

### 3.6 Existing users

- The migration backfills `role = null` and `onboarded_at = null`. The client treats null as `'student'`, so the layout is identical to today.
- **One-time role prompt:** on `/overview`, if `role` is null and the account is not new, show a `Dialog` (from `ui.tsx`): "Kaivo now adapts to you. Are you a student, teacher or working professional?" Options are the three roles, plus "Keep student". Any choice writes `role`. Dismissing writes `role='student'`, so the prompt is shown once per account. Store a local "seen" key `kaivo.rolePrompt.v1.<owner>` as well, so an offline dismissal is not shown again before the write syncs.

### 3.7 Teacher and professional hubs

- `/teaching`, NEW: My classes and timetable (reuses the timetable data model; course entries are labelled "classes"), Create (assignment, quiz or project), QR attendance, Office hours. Meetings and Conferences & papers are linked from More.
  - The **Create** actions are visible only when `useLmsCapabilities()` (from 031 Phase C) reports `canCreate` for at least one course. Otherwise the card explains "Connect your LMS with teacher access".
- `/work`, NEW: Tasks & projects, Meetings, Follow-ups.
- Shared NEW screens:
  - `/meetings` (teacher and professional)
  - `/conferences` (teacher: CFP deadlines and paper status)
  - `/office-hours` (teacher)
  - `/follow-ups` (professional)
- Storage: v1 stores these as **local-first personal items** using the existing offline personal domain, the same pattern as journal and notes. Each gets a new Supabase table with owner RLS (see 4). They feed reminders through the existing reminder machinery (`features/planner` notifications).
- Hisaab extras:
  - reimbursements (teacher): a Hisaab ledger tag `reimbursement` with "claimed / paid" status
  - invoices (professional): an `invoice` entry type with client, amount, due and paid

  Both are extensions inside `features/hisaab`, not new apps.

### 3.8 Role Overviews

`overview.tsx` renders `config.overviewSections` from a section registry (NEW `features/role/overview-sections.tsx`):

| Role | Sections |
|---|---|
| student | `nextClassTicket`, `examCountdown`, `deadlines` (existing 028 components moved into the registry) |
| teacher | `nextClassToTeach` (room, section, student count), `meetingsToday`, `officeHours`, `nextConferenceDeadline` |
| professional | `nextMeeting`, `todaysTasks`, `followUps` |

Every section receives `now` from `usePlannerClock()` as a prop.

### 3.9 LMS role mapping (031 tie-in)

- After the Moodle token login, call `core_enrol_get_users_courses` and, per course, `core_enrol_get_enrolled_users_with_capability` or the user's roles. Map `editingteacher` and `teacher` to `teach`, and `student` to `learn`. Store the mapping per course in the LMS cache.
- `useLmsCapabilities()` returns `{ teachCourses, learnCourses, canCreate }`.
- **Rule:** never read `profile.role` inside LMS code. A student-role user who teaches a lab still sees Create on that course's page. A teacher-role user with no teacher enrolments sees no Create actions.
- If a user's LMS roles disagree with their app role (for example, only `editingteacher` enrolments but role=student), show a non-blocking suggestion card once: "Looks like you teach on the LMS. Switch to the Teacher layout?"

### 3.10 Feature flags

Kaivo has no remote flag service. Add `mobile/src/lib/flags.ts` (NEW): flags are read from `process.env.EXPO_PUBLIC_*` with in-code defaults.

| Flag | Default | Effect |
|---|---|---|
| `EXPO_PUBLIC_FLAG_NEW_SIGNIN` | on | `sign-in.tsx` instead of the old welcome screen |
| `EXPO_PUBLIC_FLAG_AUTH_AZURE` / `_EMAIL` | off until providers are configured in Supabase | Hide buttons |
| `EXPO_PUBLIC_FLAG_ONBOARDING` | on | |
| `EXPO_PUBLIC_FLAG_ROLE_TABS` | off → on in P2 | |
| `EXPO_PUBLIC_FLAG_TEACHER_HUB` / `_WORK_HUB` | off until P3/P4 | Roles without a hub fall back to the student layout, and the role picker shows "coming soon" |

Document the new keys in `mobile/.env.example`.

## 4. Data model and migration sketch

NEW `backend/supabase/migrations/202612110001_role_based_app.sql`:

```sql
begin;
alter table public.student_profiles
  add column if not exists role text check (role in ('student','teacher','professional')),
  add column if not exists role_context text check (role_context is null or char_length(role_context) <= 40),
  add column if not exists interests text[] not null default '{}'
    check (cardinality(interests) <= 30),
  add column if not exists onboarded_at timestamptz;
comment on table public.student_profiles is 'Kaivo profile for every role (student, teacher, professional). Name kept for compatibility.';

-- Extend the existing RPC instead of replacing its signature (old clients keep working).
create or replace function public.save_profile_role(
  expected_revision bigint, profile_role text, profile_role_context text,
  profile_interests text[], mark_onboarded boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result public.student_profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if profile_role is not null and profile_role not in ('student','teacher','professional') then
    raise exception 'Invalid role' using errcode='22023'; end if;
  if exists (select 1 from unnest(coalesce(profile_interests,'{}')) i where char_length(i) > 40) then
    raise exception 'Interest too long' using errcode='22023'; end if;
  update public.student_profiles set
    role = profile_role, role_context = profile_role_context,
    interests = coalesce(profile_interests,'{}'),
    onboarded_at = case when mark_onboarded then coalesce(onboarded_at, now()) else onboarded_at end,
    revision = revision + 1, updated_at = now()
  where id = auth.uid() and revision = expected_revision
  returning * into result;
  if not found then raise exception 'Profile changed' using errcode='40001'; end if;
  return to_jsonb(result);
end $$;
revoke all on function public.save_profile_role(bigint,text,text,text[],boolean) from public, anon;
grant execute on function public.save_profile_role(bigint,text,text,text[],boolean) to authenticated;

-- Provider-agnostic access gate
create or replace function public.mobile_account_user(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.identities i join auth.users u on u.id = i.user_id
    where i.user_id = person and (i.provider in ('google','azure')
      or (i.provider = 'email' and u.email_confirmed_at is not null)));
$$;
revoke all on function public.mobile_account_user(uuid) from public, anon, authenticated;
create or replace function public.mobile_account_access() returns boolean
language sql stable security definer set search_path = '' as $$ select public.mobile_account_user(auth.uid()); $$;
grant execute on function public.mobile_account_access() to authenticated;
-- Keep old name working for shipped clients:
create or replace function public.mobile_google_access() returns boolean
language sql stable security definer set search_path = '' as $$ select public.mobile_account_user(auth.uid()); $$;
commit;
```

RLS on `student_profiles` is unchanged: the existing owner-only select, insert and update policies already cover the new columns. The client still cannot set `revision` directly, because writes go through the RPCs.

New personal tables. They follow the existing owner pattern: `owner uuid references auth.users on delete cascade`, RLS `(select auth.uid()) = owner` for all four verbs, `revision`, `updated_at`, and sync-cursor columns that match `202610130001_mobile_offline_sync.sql`.

- `meetings` (title, starts_at, ends_at, location, link, notes, kind `meeting|office_hours`, recurrence rule)
- `conference_items` (name, cfp_deadline, notification_date, paper_title, status `idea|drafting|submitted|accepted|rejected|presented`)
- `work_tasks` (title, project, due_at, status, priority)
- `follow_ups` (person, topic, due_at, done)
- Hisaab: invoice and reimbursement go in as columns or tags on the existing Hisaab entry table. Check `features/hisaab/model.ts` and the Hisaab migration before choosing; add columns rather than a new table if the entry table can hold them.

Each table needs a matching offline domain in `mobile/src/lib/offline/` and a pull-gate entry. See `tests/offline-schema.test.ts` and `tests/pull-gate.test.ts` for what must be registered.

## 5. Risks

| Risk | Mitigation |
|---|---|
| The Google-only gate (`mobile_google_user`) is used by RLS or functions elsewhere; Azure and email users are silently blocked | Grep every caller in P0. Add an integration check: sign in with an email test user and hit each domain. |
| The same person signs in with Google and later Microsoft and gets two accounts | Supabase links identities automatically only for the same verified email. Document it. Settings → Account later gets "Link Microsoft", using `linkIdentity` as Google already does. |
| Microsoft tenant restrictions (SHU Entra may block consent) | Use the `common` tenant. Test with an SHU account early (P1). Keep Google and email as fallbacks. |
| Email sign-up spam / unconfirmed accounts | Require email confirmation. The access gate requires `email_confirmed_at`. Use Supabase rate limits and CAPTCHA (hCaptcha / Turnstile) if abuse appears. |
| Revision conflicts between onboarding and the auto-created profile | Commit once at the end with the latest `revision`. Retry once on `40001` after reloading. |
| Role change mid-session leaves stale screens in the stack | `setRole` then `router.replace('/overview')` resets the stack. |
| React Compiler + config object identity churn | The config objects are module constants. Screens read them directly, with no `useMemo` over derived arrays. |
| Users think the role grants LMS powers | The copy in role step and Settings says "Changes your layout. Your LMS decides what you can do in courses." |
| Typed routes not yet generated for new files | Use `as never` casts until `expo start` regenerates `.expo/types`. Remove them in P7. |

## 6. Testing strategy

- **Unit** (`node --test`, `mobile/tests/*.test.ts`):
  - NEW `role-config.test.ts`: every role has 5 tabs, hub route exists, More groups exclude Classroom for teacher and professional, overview section ids resolve
  - NEW `onboarding.test.ts`: draft reducer, skip semantics, validation
  - NEW `auth-email.test.ts`: email and password validation
  - extend `foundation.test.ts`: profile parsing with and without the new fields, legacy cache compatibility
  - extend `offline-schema.test.ts` for the new tables
  - NEW `lms-roles.test.ts`: Moodle role → capability mapping
- **Database:** SQL tests or a manual script covering the RLS denial matrix (user A cannot read or update B's meetings), the `save_profile_role` validation, and `mobile_account_access` for each provider.
- **Manual QA matrix:** 3 roles × 3 providers × online/offline cold start × light/dark × Android/iOS/web, plus role switch, the existing-user prompt and Skip at every step.
- **Gates:**
  - `npx tsc --noEmit`
  - `npx expo lint`: 2 known errors are accepted, in `offline-status.tsx` and `workout-detail.tsx`
  - `npm test`: 266 tests pass today, and the count must only grow

## 7. Rollout phases

| Phase | Content | Ships behind |
|---|---|---|
| P0 | Migration, model types, `useRole`, config registry, flags, generic access gate | none (invisible) |
| P1 | New sign-in, Microsoft + email auth, onboarding, existing-user prompt | `NEW_SIGNIN`, `AUTH_*`, `ONBOARDING` |
| P2 | Role-aware tabs, More, route guard, Settings role switch | `ROLE_TABS` |
| P3 | Teaching hub, meetings, office hours, conferences, reimbursements | `TEACHER_HUB` |
| P4 | Work hub, tasks, follow-ups, invoices | `WORK_HUB` |
| P5 | Role Overviews | ships with P3/P4 |
| P6 | LMS role mapping + Create gating | depends on 031 Phase B/C |
| P7 | QA, typed-route cleanup, prebuild, store notes | |

**CNG:** `mobile/android/` is generated. Changes to the scheme or auth redirect in `app.json` (for example, an added intent filter for email confirmation links) need `npx expo prebuild` to regenerate `android/`. Never hand-edit `android/`.

## 8. Open questions

1. **Customize navigation vs fixed tabs.** Today slots 2 and 4 are user-chosen (`customize-navigation.tsx`). Should the role tabs replace that feature, or should the hub be fixed and slot 4 stay customizable with Hisaab as the default? The plan hides the feature behind a flag pending this answer.
2. **Microsoft tenant.** Should sign-in use `common` or be locked to the SHU tenant? Will SHU IT grant admin consent?
3. **Duplicate accounts across providers.** Do we auto-link by email? Supabase's default links only the same verified email.
4. **Teacher hub without LMS Phase C.** Should Create be a local draft/reminder until the SHU plugin exists, or be hidden?
5. **Clubs and Project Rooms for teachers and professionals.** Neither appears in the teacher or professional lists. The plan hides Rooms for those roles and keeps Clubs for students only, but this needs confirmation.
6. **Web app.** Does the web app (it shares `student_profiles`) also adopt roles now, or only read and ignore them?
7. **Interests.** Are interests used now (AI planner context, Overview tips), or only stored?
