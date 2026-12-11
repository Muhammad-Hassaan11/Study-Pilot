# 032 Clarify: open questions and decisions

Each question below has a **recommended default**. Implementation can go ahead with the default unless the owner decides otherwise. Record each answer in the Decision column.

| ID | Question | Options | Recommended default | Decision |
|---|---|---|---|---|
| Q-01 | Should onboarding run for existing users after the update? | (a) Full onboarding (b) One-time role sheet only (c) Nothing | **(b)**: a single sheet, with role defaulting to student | |
| Q-02 | Is the name step required? | Required / optional | **Required**, but pre-filled from Microsoft or Google | |
| Q-03 | Is a username needed now? | Yes / later | **Later**: hide the field until Rooms or Clubs need handles | |
| Q-04 | Can a person hold several roles (teacher and PhD student)? | Single / multi | **Single for v1**; the data model allows an array later | |
| Q-05 | Should teachers see Clubs? | No / as advisor | **No in v1**; advisor support comes later | |
| Q-06 | Where are Meetings and Conferences stored? | Local-only / Supabase | **Supabase with local cache**, the same pattern as the planner | |
| Q-07 | Who can scan the QR attendance code? | Kaivo students only / anyone with the link | **Kaivo students in the same LMS course or class code** | |
| Q-08 | Where does attendance data go? | Kaivo only / also the LMS | **Kaivo plus CSV export**; LMS sync only if the Attendance plugin exists | |
| Q-09 | Does the "Join" button need calendar integration? | Manual link / Google or Outlook calendar | **Manual link in v1**; calendar sync later | |
| Q-10 | Do follow-ups send messages? | Never / draft only | **Never send. An AI draft is shown and the user sends it themselves.** | |
| Q-11 | Microsoft tenant | Any account / university-only | **Any account** (`common`); a university can be pinned later for SSO | |
| Q-12 | Email verification | Required before use / soft | **Soft**: use the app right away, with a banner until the email is verified | |
| Q-13 | Do interests change the tabs? | Yes / no | **No**: interests only reorder the Overview and More | |
| Q-14 | Role switch frequency | Unlimited / limited | **Unlimited**, with a confirmation sheet | |
| Q-15 | If the LMS reports teacher but the Kaivo role is Student | Auto-switch / suggest | **Suggest once**, and never switch automatically | |
| Q-16 | Professional + LMS | Hide / allow | **Hide** (no LMS for professionals) | |
| Q-17 | Reimbursements and invoices | New module / Hisaab flags | **Hisaab flags plus status filters**, with no new module | |
| Q-18 | Analytics | Track onboarding funnel? | **Yes, local perf log only**; no third-party analytics | |

### Raised while reading the code (see plan.md §8)

| ID | Question | Options | Recommended default | Decision |
|---|---|---|---|---|
| Q-19 | The tabs are customizable today (Customize Navigation, 2 user slots). Does the role fix slots 2 and 4, or does one slot stay customizable? | Fixed / keep 1 custom slot | **Hub fixed; the Hisaab slot stays customizable.** Customize Navigation is hidden behind a flag until this is decided | |
| Q-20 | Auth only allows Google today (`mobile_google_access`). Should accounts be linked when the same person signs in with different providers? | Auto-link by verified email / manual | **Manual linking** in Settings; no automatic linking | |
| Q-21 | What does the teacher "Create" card do before LMS Phase C? | Local drafts / hidden | **Hidden**, with "Connect your LMS" shown instead | |
| Q-22 | Do teachers and professionals get Project Rooms? | Yes / no | **Yes** for Rooms (they're generic); **no** for Clubs | |
| Q-23 | Does the web app (which shares `student_profiles`) adopt roles now? | Now / later | **Later**: the web app treats a missing role as student | |
| Q-24 | Are interests used in v1 beyond being stored? | Store only / reorder Overview and More / feed the AI planner | **Reorder the Overview and More only** | |
| Q-25 | Moodle's non-editing `teacher` role: show Create? | Show / hide | **Hide**: only `editingteacher` gets Create | |

## Assumptions (state them and check them)

- **A-01** The Supabase project supports enabling the `azure` and `google` providers. The owner configures client IDs and secrets in the dashboard, and these are never committed.
- **A-02** The existing `auth/callback.tsx` route can handle OAuth redirects for both providers.
- **A-03** The planner's local-first storage pattern can host Meetings, Conferences, Tasks and Follow-ups as new record kinds, or as sibling stores.
- **A-04** The LMS role per course comes from Moodle once spec 031 phase B is live. Before then, teacher LMS tools are hidden.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Role-based navigation breaks deep links | Crashes or blank screens | A route guard plus the "not part of your setup" screen (REQ-ROLE-004) |
| Teacher features grow too big for v1 | Delay | Phase them: Teaching hub shell → Meetings → Conferences → Office hours → QR attendance |
| OAuth misconfiguration | Users can't sign in | Email always works as a fallback, and Microsoft and Google can be turned off by flag |
| Existing users confused by the role sheet | Support load | The sheet can be dismissed, the default stays student, and the role can be changed in Settings |
| Auto-advance mis-taps | Wrong role saved | Back is always available, and the role can be changed later |
