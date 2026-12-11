# 032 Role-based app: implementation guide

For the engineer building [plan.md](plan.md) and [tasks.md](tasks.md). Paths are relative to `mobile/` unless they start with `backend/` or `specs/`. Files marked **NEW** do not exist yet.

## 0. Ground rules

- **The role is layout, never permission.** Never gate data access or LMS actions on `profile.role`. LMS rights come from Moodle course roles (spec 031). Supabase data is owner-scoped by RLS.
- **One config object drives tabs, More, Overview and route guards.** Do not sprinkle `role === 'teacher'` checks through screens. If you need a new difference, add a field to `RoleConfig`.
- **Reuse existing primitives** from `src/components/ui.tsx`: `Screen`, `Txt`, `Button`, `Touch`, `Card`, `Row`, `Notice`, `Dialog`, `PageHeader`, `Avatar`. Use theme colours via `useStudyTheme()` (`src/theme/provider.tsx`) and tokens from `src/theme/tokens.ts`.

## 1. Types (`src/features/foundation/model.ts`)

```ts
export const roles = ['student', 'teacher', 'professional'] as const;
export type Role = typeof roles[number];

export const roleContexts = {
  student: ['university', 'college', 'school', 'online'],
  teacher: ['university', 'college', 'school', 'online_tutoring'],
  professional: ['tech', 'design', 'business', 'finance', 'healthcare', 'freelance'],
} as const satisfies Record<Role, readonly string[]>;
export type RoleContext = typeof roleContexts[Role][number];

export type Profile = {
  /* existing: id, name, university, timezone, appearance, revision, … */
  role: Role | null;            // null = not chosen (treated as 'student')
  roleContext: RoleContext | null;
  interests: string[];          // ≤ 30 items, each ≤ 40 chars
  onboardedAt: string | null;   // ISO
};

export type AccountKind = 'device' | 'anonymous' | 'google' | 'azure' | 'email';
export type Account = { id: string; kind: AccountKind; email?: string };
export const isFullAccount = (kind: AccountKind | undefined) =>
  kind === 'google' || kind === 'azure' || kind === 'email';
```

**Parsing.** In `fromRow` (provider.tsx) and in the cached-profile validation (provider.tsx ~line 89, and `profileDocument` in `src/lib/offline/personal-domain.ts`), treat a missing field as its default:

- `role` → `null`
- `roleContext` → `null`
- `interests` → `[]`
- `onboardedAt` → `null`

Reject a role that is set but not in `roles`. **Do not** make the existing validity check fail on old caches, or offline cold starts after the upgrade will drop users to sign-in.

## 2. Role registry (**NEW** `src/features/role/config.ts`)

```ts
import type { Href } from 'expo-router';
import type { IconName } from '@/components/icon';
import type { Role } from '@/features/foundation/model';

export type TabSpec = { id: string; label: string; icon: IconName; href: Href; accessibilityLabel?: string };
export type MoreRow = { title: string; description: string; icon: IconName; href: Href; flag?: FlagName };
export type MoreGroup = { title: string; rows: MoreRow[] };
export type OverviewSectionId =
  | 'nextClassTicket' | 'examCountdown' | 'deadlines'                          // student (028)
  | 'nextClassToTeach' | 'meetingsToday' | 'officeHours' | 'nextConferenceDeadline' // teacher
  | 'nextMeeting' | 'todaysTasks' | 'followUps'                                 // professional
  | 'lmsRoleSuggestion';

export type RoleConfig = {
  role: Role;
  label: string;                      // "Student" | "Teacher / Lecturer" | "Working professional"
  hub: TabSpec;                       // Classroom | Teaching | Work
  tabs: readonly [TabSpec, TabSpec, TabSpec, TabSpec, TabSpec]; // Overview · hub · AI · Hisaab · More
  moreGroups: readonly MoreGroup[];
  overviewSections: readonly OverviewSectionId[];
  allowedShortcuts: readonly ShortcutId[];   // from features/navigation/preferences.tsx
  hubRoutes: readonly string[];              // e.g. ['/classroom','/courses','/exams'] for the student
  copy: { hubEmpty: string; aiPlaceholder: string };
};

export const roleConfigs: Record<Role, RoleConfig> = { student: {...}, teacher: {...}, professional: {...} };
export function roleConfig(role: Role | null): RoleConfig { return roleConfigs[role ?? 'student']; }
```

**Contents** (taken from the product decision):

| | Student | Teacher | Professional |
|---|---|---|---|
| hub | Classroom `/classroom` (icon `book`) | Teaching `/teaching` | Work `/work` (icon `briefcase`) |
| More groups | Clubs & Rooms, Wellness & Activities, Career, Journal, Reminders, Preferences | Meetings, Conferences & papers, Wellness, Career (CV/achievements), Reminders, Journal, Preferences | Wellness, Career (growth/CV), Reminders, Journal, Preferences |
| Overview | nextClassTicket, examCountdown, deadlines | nextClassToTeach, meetingsToday, officeHours, nextConferenceDeadline | nextMeeting, todaysTasks, followUps |

**Rules for the object:**

- Keep the objects as **module-level constants**, so identity is stable and the React Compiler can skip re-renders.
- Never build them inside components.
- Rows behind a disabled flag are filtered at read time: `rows.filter(r => !r.flag || flags[r.flag])`.
- The current More list in `src/app/workspace.tsx` (the `groups` array) becomes `roleConfigs.student.moreGroups` verbatim, so the student layout does not change.

## 3. `useRole()` (**NEW** `src/features/role/provider.tsx`)

```ts
export type RoleState = {
  role: Role;                         // never null; defaults to 'student'
  chosen: boolean;                    // profile.role !== null
  config: RoleConfig;
  needsRolePrompt: boolean;           // !chosen && !isNewProfile && account is full && !seenLocally
  ready: boolean;                     // foundation loaded
  setRole(next: { role: Role; roleContext?: RoleContext | null; interests?: string[]; markOnboarded?: boolean }): Promise<void>;
};
export function useRole(): RoleState;
export function RoleGate({ hub, children }: { hub: 'classroom' | 'teaching' | 'work'; children: ReactNode }): JSX.Element;
```

- **No new React context is needed.** `useRole` derives from `useFoundation()`. `setRole` calls a new `saveRole` exposed by `FoundationProvider`, which mirrors `saveProfile`:
  - online: RPC `save_profile_role`
  - offline: `saveOfflineChange(owner,'profile',change)` with the new fields
- On a `40001` conflict, reload the profile and retry once. If that also fails, throw `"Your profile changed on another device. Try again."`.
- **After a role change:** call `router.replace('/overview' as never)` so stale hub screens leave the stack.
- `RoleGate`: if the hub does not match `config.hub`, a student on `/teaching` or `/work` gets a calm `Notice` with a "Change role in Settings" button. For other mismatches, `<Redirect href={config.hub.href} />`.

## 4. Auth

### 4.1 Provider API (`src/features/foundation/provider.tsx`)

Add these to the `Foundation` type:

```ts
signInWithProvider(provider: 'google' | 'azure'): Promise<void>;
signInWithEmail(email: string, password: string): Promise<void>;
signUpWithEmail(email: string, password: string): Promise<'signed-in' | 'confirm-email'>;
resetPassword(email: string): Promise<void>;
isNewProfile: boolean;   // true only when this session created the student_profiles row
```

- `google()` becomes `(separate) => signInWithProvider('google')`, keeping the existing link-identity logic for legacy migration.
- For Azure, use the same `signInWithOAuth({ provider: 'azure', options: { redirectTo, skipBrowserRedirect: true, scopes: 'email openid profile' } })`, then the `WebBrowser.openAuthSessionAsync` pattern already used for Google.
- **Identity check.** Replace `identities?.some(i => i.provider === 'google')` with `some(i => ['google','azure','email'].includes(i.provider))`, and replace `rpc('mobile_google_access')` with `rpc('mobile_account_access')`. For email, `verified.user.email_confirmed_at` must be set. Otherwise show "Confirm your email to continue" and sign out locally.
- **Account kind.** Set `kind` from the identity actually used (`session.user.app_metadata.provider`).
- **`isNewProfile`.** Set it in the branch where `student_profiles` had no row and the upsert created one (~line 134). Reset it on sign-out or owner change.

### 4.2 Sign-in screen (**NEW** `src/app/sign-in.tsx`)

**Layout:** a vertically centered column.

1. A 88 pt app-icon tile: dark-green rounded square with a white K. Add a `KaivoMark` export to `components/icon.tsx`, based on `assets/branding/mark.svg`.
2. "Kaivo" (`Txt variant="brand"`).
3. "Calm for busy days." (`variant="muted"`).
4. The buttons:
   - `Button title="Continue with Microsoft"` (primary) with a `MicrosoftMark` icon (**NEW** in icon.tsx)
   - `Button secondary title="Continue with Google" icon={<GoogleMark/>}`
   - `Button secondary title="Continue with Email"` → `router.push('/sign-in-email' as never)`

**Behaviour:**

- One `busy` state per provider, so only that button spins and the others are disabled.
- Errors go in a `<Notice error>` above the buttons.
- Show `!authConfigured` (from `@/lib/supabase`) as the same notice the current `index.tsx` shows.
- **User cancelled OAuth:** no error. Just reset busy.

### 4.3 Email screen (**NEW** `src/app/sign-in-email.tsx`)

- **Tabs:** a segmented control with `accessibilityRole="tab"` and `accessibilityState={{selected}}`.
- **Fields:** email, password with a show/hide `Touch` (label "Show password" / "Hide password"), and confirm password (Create account only).
- **Validation** (**NEW** `src/features/foundation/auth-validation.ts`, pure, unit-tested):
  - email: trimmed and lowercased, `^[^\s@]+@[^\s@]+\.[^\s@]+$`, ≤ 254 chars → "Enter a valid email address."
  - password (create): 8–72 chars, with at least one letter and one number → "Use at least 8 characters with a letter and a number." Sign-in only checks that it is non-empty.
  - confirm must match → "Passwords don't match."
  - Validate on blur and on submit, not on every keystroke before the first blur.
- **Error mapping:**

  | Supabase error | Message |
  |---|---|
  | `invalid_credentials` | "Email or password is incorrect." |
  | `email_not_confirmed` | "Confirm your email first. Resend link" (a resend action) |
  | `user_already_exists` | "An account already uses this email. Sign in instead." (switch tab) |
  | `over_request_rate_limit` | "Too many tries. Wait a minute and try again." |
  | network | "You're offline. Connect and try again." |

- **Forgot password:** `resetPassword(email)` always shows "If an account exists, we've sent a reset link." This avoids revealing which emails exist.
- **After sign-up** with confirmation on: show a "Check your inbox" state with Resend and "Use a different email".

### 4.4 Callback

`src/app/auth/callback.tsx` must handle:

- `code` (PKCE exchange) for google, azure and email confirmation
- `type=recovery` → `router.replace('/reset-password' as never)` (**NEW** screen, calls `supabase.auth.updateUser({ password })`)

Check `+native-intent.tsx`, so the email links (`kaivo://auth/callback?...`) route there.

### 4.5 `index.tsx` routing

```tsx
if (loading) return <Splash/>;                        // no flash
if (!account) return <Redirect href={'/sign-in' as never}/>;
if (legacy) return <Redirect href="/migration"/>;
if (isNewProfile && !profile?.onboardedAt && flags.onboarding) return <Redirect href={'/onboarding/name' as never}/>;
return <Redirect href="/overview"/>;
```

Register `sign-in`, `sign-in-email`, `reset-password` and `onboarding` in the **unauthenticated** part of `src/app/_layout.tsx`, next to `index` and `auth/callback`. Register `teaching`, `work`, `meetings` and the other hub screens in the authenticated block.

## 5. Onboarding (**NEW** `src/app/onboarding/`)

| File | Notes |
|---|---|
| `_layout.tsx` | `<OnboardingDraftProvider><Stack screenOptions={{ headerShown:false, gestureEnabled:false }}/></OnboardingDraftProvider>` plus a top bar with `<ProgressBar step={n} of={5}/>` and a Skip `Touch`. Derive the step from `useSegments()`. |
| `name.tsx` | `TextInput` for the name (≤ 80 chars, same rule as `validateProfile`), prefilled from `user.user_metadata.full_name ?? name`. Avatar picker reuses `features/profile/photos.ts`. Upload after commit, or immediately if online, with a non-blocking failure: "Photo will upload later". |
| `role.tsx` | Three large `Touch` cards, `accessibilityRole="radio"`. On press: `dispatch({type:'role', role})`, then `setTimeout(() => router.push('/onboarding/context'), 250)` so the selection animates. Clear the timer on unmount. Changing the role clears `roleContext` and the role-specific interests. |
| `context.tsx` | Options from `roleContexts[draft.role]`, with the same auto-advance pattern. |
| `interests.tsx` | Two blocks. **Role feature boxes:** for example, Student "Timetable & classes", "Exams", "Clubs", "Money"; Teacher "Classes & attendance", "Meetings", "Conferences & papers", "Reimbursements"; Professional "Tasks & projects", "Meetings", "Follow-ups", "Invoices". **Shared topic chips:** for example "Fitness", "Reading", "Coding", "Design", "Finance", "Wellbeing", "Career growth". `accessibilityRole="checkbox"` with `accessibilityState={{checked}}`. Tick boxes only, no free text. Continue is always enabled. |
| `done.tsx` | "All set, {firstName}." Commits on mount: `saveProfile({name})`, then `setRole({..., markOnboarded:true})`. Show a spinner, and on error show a `Notice` with Retry (keep the draft). Success → `router.replace('/overview')`. |

**Draft model** (**NEW** `src/features/onboarding/model.ts`):

```ts
export type OnboardingDraft = { name: string; photoUri: string | null; role: Role | null; roleContext: RoleContext | null; interests: string[] };
export type OnboardingAction =
  | { type: 'name'; name: string } | { type: 'photo'; uri: string | null }
  | { type: 'role'; role: Role } | { type: 'context'; value: RoleContext }
  | { type: 'toggleInterest'; id: string };
export function reduceDraft(d: OnboardingDraft, a: OnboardingAction): OnboardingDraft;
export function draftToCommit(d: OnboardingDraft): { name?: string; role: Role; roleContext: RoleContext | null; interests: string[] }; // role ?? 'student'
```

**Skip:** call `draftToCommit`, run the same commit as `done.tsx`, then `replace('/overview')`.

**Back button:** Android hardware back on step 1 does nothing. Do not exit to sign-in while signed in.

## 6. Navigation

### 6.1 Tabs (`src/components/ui.tsx` → `BottomTabs`)

```tsx
const { config } = useRole();
const tabs = flags.roleTabs ? config.tabs : legacyTabsFromPreferences(preferences);
```

- Change the `TabName` union to `string`, or `TabSpec['id']`. Screens pass the tab **id** (`tab="classroom"`), not a display label.
- The current `selected` mapping (`'Notes' → 'Study Notes'` and so on) goes away when ids are used.
- Keep the special AI centre button rendering keyed by `id === 'ai'`.

### 6.2 More (`src/app/workspace.tsx`)

Replace the static `groups` with `useRole().config.moreGroups`, after flag filtering. The row rendering stays as is.

### 6.3 Customize navigation

`src/features/navigation/preferences.tsx`: when `flags.roleTabs` is on, `customize-navigation.tsx` either:

- shows only `config.allowedShortcuts`, if product keeps the custom slot 4, or
- is removed from More.

This is pending open question 1 in the plan.

### 6.4 Hubs

- **`src/app/teaching.tsx`** (**NEW**). Wrap it in `<RoleGate hub="teaching">` and use `Screen tab="teaching"`. Sections, as `Card`s:
  - Today's classes, from the timetable model, with room, section and student count
  - Create, gated by `useLmsCapabilities().canCreate`, with fallback copy
  - Take attendance (QR)
  - Office hours
  - Links: Meetings, Conferences & papers
- **`src/app/work.tsx`** (**NEW**). Tasks & projects (due today first), Meetings today, Follow-ups due.
- **`src/app/classroom.tsx`** is unchanged apart from the `RoleGate` wrapper and the tab id.
- **Other NEW routes:** `meetings.tsx`, `meeting-editor.tsx`, `office-hours.tsx`, `conferences.tsx`, `conference-editor.tsx`, `work-tasks.tsx`, `work-task-editor.tsx`, `follow-ups.tsx`, `follow-up-editor.tsx`, `sign-in.tsx`, `sign-in-email.tsx`, `reset-password.tsx`, `onboarding/*`.
- Editors get `options={{gestureEnabled:false}}` in `_layout.tsx`, like the existing editors.

## 7. Overview (`src/app/overview.tsx`)

**NEW** `src/features/role/overview-sections.tsx`:

```tsx
type SectionProps = { now: number; timezone: string };
export const overviewSections: Record<OverviewSectionId, (p: SectionProps) => JSX.Element | null> = { ... };
```

```tsx
// overview.tsx
const now = usePlannerClock();
const zone = profile?.timezone || 'UTC';
const { config } = useRole();
config.overviewSections.map(id => { const S = overviewSections[id]; return <S key={id} now={now} timezone={zone}/>; })
```

- Each section returns `null` when it has nothing to show, and the role's first section owns the empty-state CTA.
- Move the existing student components without changing their visuals (028 must stay pixel-identical).
- Render `<RolePrompt/>` (**NEW**, `src/features/role/role-prompt.tsx`, built on `Dialog`) when `needsRolePrompt` is true.

## 8. LMS role mapping (**NEW** `src/features/lms/roles.ts`, or inside the 031 LMS folder)

```ts
export type CourseCapability = 'teach' | 'learn' | 'none';
export function mapMoodleRoles(shortnames: string[]): CourseCapability {
  if (shortnames.some(r => r === 'editingteacher' || r === 'teacher' || r === 'manager')) return 'teach';
  if (shortnames.includes('student')) return 'learn';
  return 'none';
}
export function useLmsCapabilities(): { teachCourses: number[]; learnCourses: number[]; canCreate: boolean };
```

- `canCreate` = `teachCourses.length > 0` **and** the Phase C plugin is available.
- Moodle still enforces permissions server-side. The client gating is only to avoid showing broken buttons.
- `teacher` (non-editing) can grade but cannot create activities on stock Moodle. Treat it as `teach` for display, but check the plugin's capability response before showing Create (open item for 031).

## 9. Error states and copy

| Situation | UI |
|---|---|
| Offline on sign-in | `Notice`: "You're offline. Connect to sign in." Buttons stay enabled; the tap retries. |
| Role save fails offline | Queued silently; the layout changes immediately (optimistic). The sync badge shows pending. |
| Role save conflict twice | `Notice` on Settings with Retry. |
| Hub data empty | Calm empty card with one primary action, for example "Add your first class". |
| LMS not connected (teacher) | Create card: "Connect your LMS to create assignments and quizzes." → Settings → Connect LMS. |
| Microsoft blocked by tenant | Map the `access_denied` / `AADSTS65001` messages to "Your organisation hasn't allowed Kaivo yet. Use Google or Email for now." |

## 10. Accessibility

- Each onboarding step:
  - sets `accessibilityRole="header"` on the question
  - announces "Step 2 of 5" (`AccessibilityInfo.announceForAccessibility`) on focus
- **Auto-advance:** with a screen reader on (`AccessibilityInfo.isScreenReaderEnabled()`), disable it and show a Continue button instead. Auto-advance surprises screen-reader users.
- All targets are at least 44×44 pt. Choice cards use radio or checkbox roles with a state.
- Respect font scaling (no fixed heights on text containers).
- **Colour contrast:** dark-green icon tile and buttons must meet 4.5:1 for text. Check both themes.
- Password show/hide must update its `accessibilityLabel`.

## 11. Analytics and performance

- There is no analytics SDK in the app today. Do not add one for this spec. If one is added later, the event names are:
  - `signin_provider_tap`
  - `onboarding_step_view`
  - `onboarding_skip`
  - `role_selected`
  - `role_changed`
  - `role_prompt_answered`

  None of these may carry PII.
- **Performance:**
  - The role config is static.
  - `useRole` derives without effects.
  - Overview sections subscribe only to the providers they need.
  - Do not mount teacher or professional providers (meetings, work) for students. Mount them inside their hub routes or lazily under the Overview sections that need them.

## 12. Expo and React Compiler notes

- **Typed routes:** new route files are not in the generated `.expo/types` until `npx expo start` regenerates them. Use `href={'/teaching' as never}` / `router.push('/onboarding/role' as never)` in the meantime, and remove the casts in T-071.
- **React Compiler is on:**
  - Avoid `useMemo` and `useCallback` with complex or derived dependencies. Let the compiler memoize.
  - Do not mutate config objects.
  - Do not read refs during render.
- **No `Date.now()` / `new Date()` in render.** Use `usePlannerClock()` from `src/features/planner/clock.ts` and pass `now` down.
- Do not call hooks conditionally behind flags. Read the flag, then branch in JSX.
- **CNG:** `android/` is generated. Changes to the `scheme`, intent filters or plugins in `app.json` need `npx expo prebuild`. Do not hand-edit `android/`.
- Before writing navigation code, read the Expo Router docs for the installed SDK 57 version. The project's AGENTS.md warns that framework APIs may differ from what you remember.

## 13. Project gates

Run from `mobile/`:

```bash
npx tsc --noEmit
npx expo lint      # 2 known errors accepted: offline-status.tsx, workout-detail.tsx
npm test           # 266 passing today; must stay green and only grow
```

**New test files:**

- `tests/role-config.test.ts`
- `tests/onboarding.test.ts`
- `tests/auth-email.test.ts`
- `tests/lms-roles.test.ts`

**Extended test files:**

- `tests/foundation.test.ts`
- `tests/offline-schema.test.ts`
- `tests/pull-gate.test.ts`

Tests run with `node --experimental-strip-types --test`. Keep the tested logic in pure `.ts` modules with no React Native imports.

## 14. Backend checklist

- Migrations:
  - `202612110001_role_based_app.sql` (profile columns, `save_profile_role`, provider-agnostic access gate)
  - `202612110002_role_teacher.sql`
  - `202612110003_role_work.sql`
- Every new table gets:
  - `enable row level security`
  - `revoke all … from anon`
  - owner policies for select, insert, update and delete using `(select auth.uid()) = owner`
  - an index on `(owner, updated_at)` for sync pulls
- Functions use `security invoker` unless they must read `auth.identities` (the access gate), and always `set search_path = ''`.
- Edge Function `mobile-ai-planner`: accept an optional `role` field and ignore unknown values.
