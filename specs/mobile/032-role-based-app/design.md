# 032 Design: sign-in, onboarding, role experiences

Previews (clickable HTML, served over HTTP):

- [previews/sign-in-onboarding.html](previews/sign-in-onboarding.html) has the sign-in, email and onboarding screens.
- [previews/teacher-professional.html](previews/teacher-professional.html) has four screens: the teacher Overview, the Teaching hub, the professional Overview and the Work hub.

The previews use dummy data only.

## 1. Design principles

1. **One question per screen.** Each step asks one thing, so there is nothing else to read.
2. **Tapping moves the user forward.** Single-choice steps advance by themselves; only text entry and multi-select steps have a button.
3. **The same app, built around the person.** Tokens, components and the Overview structure are shared by all roles. Only the content and the hub change.
4. **Calm.** The design uses no red alarms for routine states, no streaks, and no invented numbers.

## 2. Tokens (unchanged from the app theme)

| Token | Value | Use |
|---|---|---|
| bg | `#FAFAF4` | Screen background |
| surface | `#FFFFFF` / `#FDFDF9` | Cards |
| ink | `#091C30` | Text |
| sec | `#52677A` | Secondary text |
| border | `#D8E1E1` | Card borders |
| mint / mintStrong | `#DCF3E2` / `#ADDDBE` | Selected states, soft fills |
| accent | `#103747` | Primary buttons, dark tickets |
| deep | `#063E2B` | Brand icon tile |
| gold | `#FFC35C` | Ticket stub, AI accents |
| focus | `#237760` | Progress, ticks, names |
| danger | `#D2453B` / surface `#FCE4E1` | Real errors only |

**Type:**
- Plus Jakarta Sans 800 for headings: 26–40 pt, with letter-spacing from −0.3 to −1.2.
- DM Sans 400–700 for body text: 12–16 pt.

**Radius:** cards 14–18, tickets 22, the brand tile 34, chips 999.

## 3. Sign-in ("E minimal")

```
┌───────────────────────────┐
│ 9:41               82%    │
│                           │
│        (mint glow)        │
│       ┌─────────┐         │
│       │   K     │  112pt  │
│       └─────────┘         │
│          Kaivo            │
│    Calm for busy days.    │
│                           │
│ [■ Continue with Microsoft]│  primary, accent bg
│ [ G Google ] [ ✉ Email ]  │  secondary, 2 columns
│  Terms · Privacy Policy   │
└───────────────────────────┘
```

- **Glow:** `radial-gradient(60% 40% at 50% 34%, mint, bg 70%)`.
- **Icon tile:** `deep` background, with the shadow `0 30 60 rgba(6,62,43,.35)`.
- **Buttons:** 54 pt high, radius 16. The Microsoft button uses the four-square logo; the Google button uses the G logo.
- **Signing-in overlay:** a full screen in bg at 96% opacity, a 42 pt spinner (mint ring with a focus-coloured arc), "Signing in with Microsoft…", and below it "You'll come right back to Kaivo."

### 3.1 Email screen

- A back button, then a segmented control (Sign in | Create account) on `#EEF1EC` with a white active pill.
- **Heading:**
  - Sign in mode: "Welcome back".
  - Create account mode: "Create your account", with the subtitle "Use any email. You can link Google or Microsoft later."
- **Fields:** 52 pt high, radius 14, with a 4 pt focus ring in `rgba(35,119,96,.12)`. The password field has a Show/Hide text button on the right.
- **Inline error:** a 12.5 pt danger-coloured line under the fields. A success note, such as "Reset link sent", uses the focus colour.
- **Footer:**
  - the primary button, at 35% opacity while disabled
  - a switch line: "New to Kaivo? **Create an account**" or "Already have an account? **Sign in**"

## 4. Onboarding

**Shared frame:**
- `[‹]` on the left, a 4-segment progress bar (5 pt, focus colour for done steps, `#E3E8E4` for the rest), and "Skip" on the right.
- An eyebrow line, "STEP n OF 4" (12 pt, 700, focus colour, letter-spacing 1.4).
- A 26 pt heading and a 14.5 pt subtitle.
- The scrollable body, with the footer button only on steps 1 and 4.

| Step | Layout | Advance |
|---|---|---|
| 1 Name | 84 pt avatar circle with initials and a + badge, "Add a photo" text; Full name and Username fields | Continue (enabled once a name is entered) |
| 2 Role | 3 option cards: 46 pt emoji tile, title, subtitle, radio on the right | **Tap** (250 ms) |
| 3 Context | 4–6 option cards for the role | **Tap** (250 ms) |
| 4 Interests | Group label "IN KAIVO" with a 2×3 tick-box grid (min 96 pt high, checkbox top-right); group label "TOPICS YOU LIKE" with pill chips that have a small square tick; counter | Finish (needs at least 1 tick) |
| Done | 120 pt mint circle with the K mark and two soft rings; "You're all set, Name!"; chips of the choices | Go to Kaivo → |

**Selected states:**
- Option card: a focus-colour border and a `#F2FBF5` fill; the radio becomes a 7 pt focus ring.
- Tick box: the same border and fill, a `0 6 16 rgba(35,119,96,.12)` shadow, and a white ✓ in a focus-colour square.
- Topic chip: a mint fill and a mintStrong border.

**Motion:** the step change is a 250 ms fade plus an 24 px slide. With Reduce motion on, it is a fade only.

## 5. Teacher

### 5.1 Teacher Overview

1. **Role chip** "TEACHER" (mint), then "Good morning, **Teacher A.**" with the name in focus colour.
2. **Ticket** (shared component with the student Overview):
   - Left side (accent): "YOU TEACH NEXT · CSC-105 LAB", the course name, "Section … · 45 students", then TIME / ROOM / ENDS.
   - Stub (gold): "IN 40 MIN" and a dark pill "QR attend ›".
3. **Today:** a card with rows of time, a coloured dot and the title.

   | Dot colour | Item type |
   |---|---|
   | focus | Meeting |
   | gold | Office hours |
   | accent | Class |

4. **Keep an eye on** (the spec 028 bento):
   - Tall gold tile: **CONFERENCE**, "6 days", a bar that fills as the deadline gets closer, the paper name and its status.
   - White tile: **CLOSING TONIGHT**, the LMS task.
   - Mint tile: **REIMBURSEMENT**, with its status.
5. Ask Kaivo, Achievements and Your life follow (spec 028).
6. **Tabs:** Overview · **Teaching** (🧑‍🏫) · AI (gold, raised) · Hisaab · More.

### 5.2 Teaching hub

- Title "Teaching".
- **LMS strip:** `#F2FBF5` with a mintStrong border: "🔗 University LMS · teacher access in 3 courses". Hidden when the LMS is not connected.
- **Create card** (accent): a gold "+" circle, "Create for a class", and "Assignment, quiz or project".
- **3×2 tile grid** of 40 pt icon squares with labels: Timetable, Attendance, Office hours, Meetings, Conferences, Announce.
- **My classes:** rows with the course, then "day time · room · students", and a chevron.
- **Stats:** 3 small cards: avg attendance, live tasks, quizzes scheduled. These are real counts only, hidden when there is no data.

## 6. Working professional

### 6.1 Professional Overview

1. **Role chip** "PROFESSIONAL" (blue tint `#E3ECF7` with `#1D4E89` text), then the greeting.
2. **Ticket:**
   - Left side: "NEXT MEETING · GOOGLE MEET", the title, "Product team · 6 people", then TIME / LENGTH / AGENDA.
   - Stub: "IN 25 MIN" and "Join ›".
3. **Today's tasks:** rows with a 20 pt checkbox, the title and a detail line. Done tasks are struck through. Chips: **High** (danger surface) and **Money** (gold surface).
4. **Keep an eye on:**
   - Tall blue tile: **FOLLOW-UPS**, "3 waiting", the names and "Oldest: 4 days ago".
   - White tile: **CERTIFICATE**, "AWS Cloud Practitioner · Exam in 12 days".
   - Mint tile: **AFTER WORK**, a wellness plan.
5. **Tabs:** Overview · **Work** (💼) · AI · Hisaab · More.

### 6.2 Work hub

- Title "Work", with filter chips Today / This week / Projects.
- **3×2 tiles:** Tasks, Projects, Meetings, Follow-ups, Contacts, Focus.
- **Project cards:** the name, "8 of 12 tasks · due 20 Dec", and a progress bar (mint track, focus fill).
- **Meetings this week:** rows with "N action items for you" or "notes ready".

## 7. More menu per role

| Group | Student | Teacher | Professional |
|---|---|---|---|
| Main | Classroom | Teaching | Work |
| Plan | Reminders | Meetings · Conferences · Office hours · Reminders | Meetings · Follow-ups · Reminders |
| Journal | Daily Journal | Daily Journal | Daily Journal |
| Wellness | Wellness · Activities | Wellness · Activities | Wellness · Activities |
| Money | Hisaab | Hisaab (+ Reimbursements) | Hisaab (+ Invoices) |
| Together | Rooms · Clubs | Rooms | Rooms · Contacts |
| Career | Career | Career | Career |
| Preferences | Profile · Settings | Profile · Settings | Profile · Settings |

## 8. States

| State | Treatment |
|---|---|
| Empty hub (new teacher) | "Add your teaching timetable", with Import photo and Add slot |
| Empty Work hub | "Add your first task", with quick-add and examples |
| LMS not connected | The LMS strip and Create card are replaced by "Connect your LMS" (secondary) |
| Offline | Spec 030: quiet. Only LMS actions show "Needs internet" |
| Route hidden for the role | A centred illustration, "This isn't part of your Kaivo setup", and Switch role / Go home buttons |

## 9. Accessibility

- Option cards use `accessibilityRole="radio"` with `checked`. Tick boxes use `accessibilityRole="checkbox"`.
- Auto-advance on tap waits about 250 ms and for the screen reader's announcement to finish.
- The ticket reads as one sentence: "You teach next, Programming Fundamentals lab, in 40 minutes, room SF-201, 45 students."
- Contrast: gold on ink and white on accent both pass AA. Secondary text is `#52677A` on `#FAFAF4`, which is 5.4:1.
