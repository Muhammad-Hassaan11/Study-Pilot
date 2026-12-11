# 032 Role-based app: sign-in, onboarding, and Student / Teacher / Professional experiences

| Field | Value |
|---|---|
| Status | Draft, waiting for approval of the previews |
| Owner | Kaivo mobile |
| Related | [027 Profile & Settings](../027-profile-settings/requirements.md) · [028 Overview](../028-overview-redesign/requirements.md) · [030 Offline quiet UI](../030-offline-quiet-ui/requirements.md) · [031 LMS connect](../031-lms-connect/requirements.md) |
| Previews | [previews/sign-in-onboarding.html](previews/sign-in-onboarding.html) · [previews/teacher-professional.html](previews/teacher-professional.html) |

Open the previews over HTTP (for example `python -m http.server`). `file://` blocks the fonts.

## 1. Why

- Kaivo started as a student app. Teachers and working professionals now want to use it too.
- Showing every user the Classroom, Clubs and LMS screens confuses people who do not study.
- The app should feel built for each person from the first screen, without making any feature harder to reach.

## 2. Goals

1. A simple new sign-in screen with three ways in: Microsoft, Google, and email with a password.
2. A short onboarding of one question per screen. Single-choice answers move on with no Next button. Interests are chosen with tick boxes only.
3. Three roles, each with its own main hub, Overview, tabs and More menu.
4. LMS permissions come from the LMS, never from the role the user picked in Kaivo.

## 3. Non-goals

- Holding more than one role at the same time (for example a teacher who is also a PhD student). This is planned later; see [clarify.md](clarify.md) Q-04.
- Admin or university dashboards.
- Grades.

## 4. Roles

| Role id | Label | Main hub | LMS |
|---|---|---|---|
| `student` | Student | Classroom | Student access (per LMS) |
| `teacher` | Teacher / Lecturer | Teaching | Teacher access (per LMS) |
| `professional` | Working professional | Work | None |

## 5. Requirements

### 5.1 Sign-in (REQ-AUTH)

- **REQ-AUTH-001** The sign-in screen follows the approved "E minimal" layout:
  - a centred dark-green K app icon (112 pt, radius 34) on a soft mint radial glow
  - the "Kaivo" wordmark
  - the line "Calm for busy days."
  - the actions pinned to the bottom of the screen
- **REQ-AUTH-002** The actions are:
  - **Continue with Microsoft**: primary, full width, dark
  - **Google** and **Email**: secondary, side by side
  - a Terms and Privacy line under the buttons
- **REQ-AUTH-003** Microsoft uses Supabase OAuth provider `azure`, so any work or school Microsoft account works. Google uses provider `google`. Both go through the existing `auth/callback` route.
- **REQ-AUTH-004** While an OAuth sign-in is running, Kaivo shows a full-screen "Signing in with `<provider>`…" state with a spinner. If the user cancels, Kaivo returns quietly to the sign-in screen with no error.
- **REQ-AUTH-005** **Email** opens the email screen. It has a segmented control with two modes:
  - **Sign in:** email, password (with Show/Hide), "Forgot password?", and a Sign in button.
  - **Create account:** full name, email, password and confirm password, and a Create account button.
- **REQ-AUTH-006** Validation is inline and appears as the user types:
  - The email must be valid: "Enter a valid email."
  - The password must be at least 8 characters: "Password needs at least 8 characters."
  - The confirm password must match: "Passwords don't match."
  - The submit button stays disabled until every field is valid.
- **REQ-AUTH-007** "Forgot password?" sends a Supabase password-reset email and then shows "Reset link sent to `<email>`." If the email field is empty, it asks the user to enter their email first.
- **REQ-AUTH-008** Server errors become plain sentences, and the user's input is kept:
  - wrong password: "Email or password is incorrect."
  - email already in use: "An account with this email already exists. Sign in instead?"
  - no network: shown as the quiet offline strip (spec 030), never as a red box
- **REQ-AUTH-009** After sign-in, an account that has already finished onboarding goes straight to the Overview. A new or unfinished account goes to onboarding, resuming at the first step it has not answered.
- **REQ-AUTH-010** The app never stores passwords. Sessions use Supabase secure storage, as today.

### 5.2 Onboarding (REQ-ONB)

- **REQ-ONB-001** Every step is full screen with one question. Each step has a back button, a 4-segment progress bar and a Skip link. Skipped steps get defaults.
- **REQ-ONB-002** **Step 1, name and photo:**
  - an optional photo, with initials shown until a photo is added
  - full name (required to continue; pre-filled from Microsoft or Google when available)
  - an optional username
- **REQ-ONB-003** **Step 2, role:** three option cards (Student, Teacher / Lecturer, Working professional). **Tapping a card saves the role and moves on after about 250 ms.** There is no Continue button.
- **REQ-ONB-004** **Step 3, context,** which depends on the role. One tap moves on.

  | Role | Question | Options |
  |---|---|---|
  | Student | Where do you study? | University · College · School · Online / self-learning |
  | Teacher | Where do you teach? | University · College · School · Online / tutoring |
  | Professional | What kind of work do you do? | Tech & software · Design & creative · Business & sales · Finance & accounting · Healthcare · Freelance / own business |

  Teachers and professionals are **never** asked "Where do you study?".
- **REQ-ONB-005** **Step 4, interests (tick boxes only):**
  - a 2-column grid of 6 role-specific feature boxes, plus shared topic chips
  - at least 1 must be ticked before Finish is enabled
  - a live counter ("3 selected")

  | Role | Feature boxes |
  |---|---|
  | Student | Classes · Money · Fitness & wellness · Clubs & friends · Career & jobs · Journaling |
  | Teacher | Classes & timetable · Attendance · Meetings · Conferences & papers · Office hours · Money |
  | Professional | Projects & tasks · Meetings · Career growth · Money · Fitness & wellness · Networking |

  Topic chips: Coding · AI · Design · Business · Sports · Gaming · Photography · Music · Travel · Reading · Research · Public speaking.
- **REQ-ONB-006** **All set:** "You're all set, `<first name>`!", chips listing what was ticked, and a "Go to Kaivo →" button. Below it: "You can change these anytime in Settings."
- **REQ-ONB-007** Answers are saved after every step, so the app can be closed mid-way and resume at the same step.
- **REQ-ONB-008** Interests decide the order of sections on the Overview and in More. Interests never hide a feature; everything stays reachable from More.

### 5.3 Role-shaped app (REQ-ROLE)

- **REQ-ROLE-001** A single role configuration defines everything the role changes: tabs, the hub route, More groups, Overview sections and LMS visibility. Screens read this configuration. No screen checks the role in scattered `if` statements.
- **REQ-ROLE-002** Tabs:

  | Role | Tabs |
  |---|---|
  | Student | Overview · **Classroom** · AI · Hisaab · More |
  | Teacher | Overview · **Teaching** · AI · Hisaab · More |
  | Professional | Overview · **Work** · AI · Hisaab · More |

- **REQ-ROLE-003** Feature visibility:

  | Feature | Student | Teacher | Professional |
  |---|---|---|---|
  | Classroom (courses, timetable, deadlines, exams, notes, focus) | ✅ | ❌ | ❌ |
  | Teaching hub | ❌ | ✅ | ❌ |
  | Work hub | ❌ | ❌ | ✅ |
  | Meetings | ❌ | ✅ | ✅ |
  | Conferences & papers | ❌ | ✅ | ❌ |
  | Office hours | ❌ | ✅ | ❌ |
  | QR attendance | ❌ | ✅ (teacher side) | ❌ |
  | Clubs | ✅ | ❌ (later: advisor) | ❌ |
  | Hisaab | ✅ | ✅ + reimbursements | ✅ + invoices |
  | Wellness / Activities | ✅ | ✅ | ✅ |
  | Career tracker + CV | ✅ jobs | ✅ CV, achievements | ✅ growth, certificates |
  | Reminders | ✅ | ✅ | ✅ |
  | Daily Journal | ✅ | ✅ | ✅ |
  | Rooms | ✅ | ✅ | ✅ |
  | Profile & Settings | ✅ | ✅ | ✅ |
  | LMS connect | ✅ student access | ✅ teacher access | ❌ |

- **REQ-ROLE-004** A route that is hidden for the current role does not crash when opened from a deep link or an old notification. It shows "This isn't part of your Kaivo setup" with two actions: "Switch role" and "Go home".
- **REQ-ROLE-005** **Changing role:**
  - Settings → Profile → "I'm a…" changes the role, after a confirmation sheet.
  - The app reshapes immediately.
  - Data is **never deleted**. Hidden features keep their data, and it comes back if the user switches back.
- **REQ-ROLE-006** **Existing users** (from before this spec) default to `student`. On their next open they see a single dismissible sheet: "Kaivo now works for teachers and professionals too. Are you a student?" It offers the three roles.

### 5.4 Teacher experience (REQ-TCH)

- **REQ-TCH-001** **Teacher Overview,** top to bottom (see the preview):
  1. a "TEACHER" chip and the greeting
  2. **"You teach next" ticket:** course and section, number of students, time, room and end time. The stub shows "IN `<n>` MIN" and a **"QR attend ›"** action.
  3. **Today:** meetings, office hours and classes, in time order
  4. **Keep an eye on:** the next conference deadline as a countdown with its status; LMS work "closing tonight"; the reimbursement status
  5. Ask Kaivo, Achievements and Your life (as in spec 028)
- **REQ-TCH-002** **Teaching hub:**
  - an LMS status line ("SHU LMS · teacher access in N courses"), shown only when the LMS is connected
  - "Create for a class" (spec 031 phase C)
  - a 6-tile grid: Timetable · Attendance · Office hours · Meetings · Conferences · Announce
  - My classes (day, time, room, students)
  - a 3-stat row: average attendance, live tasks, quizzes scheduled
- **REQ-TCH-003** **Timetable:** reuses the existing timetable engine, with labels changed from "class" to "teaching slot". Photo import works the same way.
- **REQ-TCH-004** **QR attendance:** "Start attendance" shows a rotating QR code, refreshed every 15 s, for a session that lasts at most 10 min. Students scan it in Kaivo, and the list fills live. Results can be exported as CSV. Manual edits are allowed.
- **REQ-TCH-005** **Office hours:**
  - The teacher sets weekly slots with a length and a capacity.
  - Students book through a share link or code.
  - Bookings appear on Today, with reminders.
- **REQ-TCH-006** **Meetings:** title, time, people, agenda items, notes, and action items with an owner and a due date. Action items assigned to "me" become deadlines with reminders.
- **REQ-TCH-007** **Conferences & papers:**
  - Each conference has a name, link, location and timezone.
  - Its deadlines are abstract, full paper, camera-ready and registration. They are shown in the user's timezone, with the original timezone also shown (for example "AoE").
  - Status moves through Draft → Submitted → Under review → Accepted / Rejected.
  - Each deadline gets reminders.
- **REQ-TCH-008** **Announce:** writes an announcement to the LMS course forum when there is teacher access. Otherwise Kaivo offers to share it as text.
- **REQ-TCH-009** **Hisaab:** a "Reimbursable" flag on expenses, with Submitted / Paid status.

### 5.5 Professional experience (REQ-PRO)

- **REQ-PRO-001** **Professional Overview:**
  1. a "PROFESSIONAL" chip and the greeting
  2. **"Next meeting" ticket:** title, team, number of people, time, length and agenda count. The stub shows "IN `<n>` MIN" and **"Join ›"**, which opens the meeting link when one is saved.
  3. **Today's tasks:** check off inline, with a priority chip (High) and a Money chip for invoice tasks
  4. **Keep an eye on:** follow-ups waiting (count and oldest); an upcoming certificate or exam; an after-work wellness item
  5. Ask Kaivo, Achievements and Your life
- **REQ-PRO-002** **Work hub:**
  - a filter: Today / This week / Projects
  - a 6-tile grid: Tasks · Projects · Meetings · Follow-ups · Contacts · Focus
  - project cards with progress (done / total and a due date)
  - this week's meetings, with "N action items for you"
- **REQ-PRO-003** **Tasks:** title, due date, priority, project, and an optional link to a Hisaab invoice.
- **REQ-PRO-004** **Follow-ups:** a person, a topic and a "nudge me in N days" setting. A follow-up becomes overdue when there is no reply. Kaivo never contacts anyone automatically.
- **REQ-PRO-005** **Contacts (light CRM):** name, company, where they met, notes, and the next follow-up.
- **REQ-PRO-006** **Hisaab:** invoices with client, amount, due date and Sent / Paid status. Amounts are always the user's own input, never estimated.
- **REQ-PRO-007** **Career:** skills, certifications with expiry reminders, and an achievement log that feeds the CV.

### 5.6 LMS access (REQ-LMS-ROLE)

- **REQ-LMS-ROLE-001** LMS connect is offered to students and teachers only.
- **REQ-LMS-ROLE-002** After connect, Kaivo reads the user's role **per course** from the LMS:
  - an `editingteacher` or `teacher` role gives teacher tools in that course
  - a `student` role gives student tools in that course
- **REQ-LMS-ROLE-003** Teacher tools (Create, Announce, the attendance export to the LMS) appear **only** in courses where the LMS reports a teacher role. The role picked in Kaivo never grants LMS rights.
- **REQ-LMS-ROLE-004** If the LMS says "teacher" but the Kaivo role is Student, Kaivo shows a one-time suggestion: "Looks like you teach on SHU LMS. Switch to the Teacher setup?"
- **REQ-LMS-ROLE-005** The LMS still enforces permissions on its own server. A permission error from the LMS shows "You don't have permission for this in `<course>`." and nothing is written.

### 5.7 Quality (REQ-Q)

- **REQ-Q-001** Accessibility:
  - every option card and tick box has a role and a label for the screen reader
  - auto-advance waits for the screen reader to announce the selection
  - with Reduce motion on, there are no slide animations
- **REQ-Q-002** Touch targets are at least 44×44 pt. Text scales with the system font size, up to 200%, without cutting off buttons.
- **REQ-Q-003** Only theme tokens are used, with the DM Sans and Plus Jakarta Sans fonts.
- **REQ-Q-004** Gates:
  - `npx tsc --noEmit` is clean
  - `npx expo lint` shows only the 2 known errors
  - `npm test` passes, with new tests for the role config, the onboarding reducer, validation and the LMS role mapping
- **REQ-Q-005** No real personal data in previews, tests or fixtures.

## 6. Acceptance criteria

| ID | Scenario | Expected |
|---|---|---|
| AC-01 | New user taps Continue with Microsoft | OAuth runs, then onboarding step 1 opens with the name pre-filled |
| AC-02 | Email → Create account with mismatched passwords | "Passwords don't match.", and the button stays disabled |
| AC-03 | Existing email user signs in | Overview opens; onboarding is skipped |
| AC-04 | Tap Teacher on the role step | Moves to "Where do you teach?" with no Next button |
| AC-05 | Teacher finishes onboarding | Tabs show Teaching; no Classroom anywhere; the teacher Overview appears |
| AC-06 | Professional finishes onboarding | Tabs show Work; no Classroom and no LMS; the professional Overview appears |
| AC-07 | Student opens a deep link to `/teaching` | "This isn't part of your Kaivo setup" screen with Switch role and Go home |
| AC-08 | Teacher role in Kaivo, but student in the LMS course | No Create button in that course |
| AC-09 | Switch from Student to Professional and back | All student data is still there |
| AC-10 | Kill the app on onboarding step 3 and reopen | Resumes at step 3 with earlier answers kept |
| AC-11 | Screen reader on the role step | Announces "Teacher, Lecturer, selected", then moves on |
| AC-12 | Existing user after the update | The one-time role sheet appears once |
