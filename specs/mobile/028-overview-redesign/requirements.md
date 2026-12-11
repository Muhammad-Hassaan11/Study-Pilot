# 028 Overview redesign and Achievements

Approved mockup: [overview-v11.png](overview-v11.png). Mockup data is dummy; the screen shows only the student's real data.

Screen: `mobile/src/app/overview.tsx`. Sections, top to bottom:

1. Header (Kaivo mark, bell, avatar)
2. Greeting
3. Next class ticket
4. Ask Kaivo bar
5. Keep an eye on
6. Later this week
7. Achievements
8. Your life

## Rules for the whole screen

- **REQ-OV-001** Every section reads existing providers (planner, courses, clubs, career, journal, activities, hisaab). No new backend is required for the Overview.
- **REQ-OV-002** A section with no data is hidden. The screen never shows placeholder or invented values (no fabricated money figures, names or counts).
- **REQ-OV-003** "Today", "now" and countdowns use `usePlannerClock` and refresh at least once a minute. No `Date.now()` during render.
- **REQ-OV-004** The screen uses theme tokens only (`bg #FAFAF4`, `ink #091C30`, `mint #DCF3E2`, `accent #103747`, `gold #FFC35C`, `focus #237760`). Fonts are DM Sans and Plus Jakarta Sans.
- **REQ-OV-005** Every tappable element has pressed feedback, a minimum 44×44 hit area and an accessibility label.
- **REQ-OV-006** These are not shown on the Overview:
  - streak counters
  - "safe today", "active days" or focus-minute stat cards
  - the old 4 round shortcuts
  - the date/month block
  - the "N classes and N deadlines left" subtitle

## Greeting

- **REQ-OV-010** One line: "Good morning / afternoon / evening, `<first name>`." The name is in `focus` colour.
  - Before 12:00 is morning, 12:00–16:59 is afternoon, 17:00 onwards is evening.
  - With no name, show the greeting without the name.
- **REQ-OV-011** There is no subtitle under the greeting.

## Next class ticket

- **REQ-OV-020** Shows the next class occurrence that has not ended today. If none is left today, it shows the first class of the next class day. The label changes to "TOMORROW" or the weekday.
- **REQ-OV-021** It is a ticket with two parts:
  - **Left part (`accent` background):**
    - "NEXT CLASS · `<course code>`" (the code is omitted if missing)
    - the course name, which wraps to at most 2 lines
    - the teacher, if saved
    - Time, Room and Ends
  - **Right stub (`gold` background):**
    - "IN `<n>` MIN" or "IN `<h>`H `<m>`M"
    - "NOW" while the class is running
    - an "Open ›" pill
  - The two parts are separated by a dashed divider with two semicircle notches.
- **REQ-OV-022** A field with no data (teacher, room) is removed. Its space is not left empty.
- **REQ-OV-023** Tapping anywhere on the ticket opens that class occurrence (`/class-editor` with id and date).
- **REQ-OV-024** With no classes at all, the ticket is replaced by a light card: "Add your timetable", with actions Import photo (`/timetable-import`) and Add class.

## Ask Kaivo bar

- **REQ-OV-030** A pill bar with a gold border and the text "Ask Kaivo: plan my evening…".
- **REQ-OV-031** Tapping the text opens `/ai-planner`. The gold mic button opens `/ai-planner` with voice input when voice is supported; otherwise it does the same as the text.

## Keep an eye on (unchanged from the mockup)

- **REQ-OV-040** This section is a 2-column grid:
  - **Left (tall, gold tint):** the next exam.
    - the days left, shown big
    - 7 bars: one per day of the last week before the exam, with passed days filled
    - the course name, exam type, date, time and venue
    - a "Revise with AI ✦" chip that opens `/ai-planner` with the exam as context
  - **Top right:** "DUE TONIGHT", the earliest open deadline due today.
  - **Bottom right (mint):** "CLUB", today's next club event.
- **REQ-OV-041** If a tile has no data it is hidden, and the remaining tiles take the full width. If all three are empty, the whole section is hidden.
- **REQ-OV-042** "Classroom ›" opens `/classroom`.

## Later this week

- **REQ-OV-050** Shows up to 3 open deadlines and exams due after today and within the next 7 days, sorted by due time. Items already shown in "Keep an eye on" are left out.
- **REQ-OV-051** Each row has:
  - a day column on the left (weekday abbreviation and day number)
  - a card with a coloured left border, the title, a detail line (course or place · time), and the days left on the right in the same colour
- **REQ-OV-052** The border colour depends on how close the item is:
  - ≤ 3 days: danger red `#D2453B`
  - 4–5 days: amber `#E0A12E`
  - 6–7 days: `focus`
- **REQ-OV-053** Tapping a row opens that deadline (`/deadline-editor`). "Deadlines ›" opens the deadlines list.

## Achievements

- **REQ-OV-060** A large "LATEST WIN" card (gold gradient) shows the most recently unlocked badge: its icon, name and the reason it was unlocked.
- **REQ-OV-061** The same card shows "Next: `<badge>`" with a progress bar and `current/target` for the locked badge closest to completion.
- **REQ-OV-062** Below the card is a shelf of up to 6 badge icons.
  - Unlocked badges show first, in colour.
  - Locked badges are greyed out at 35% opacity.
  - Tapping the shelf or "See all ›" opens the achievements screen (REQ-ACH-030).
- **REQ-OV-063** With no unlocked badges, the card says "Your first badge is close" and shows the nearest badge's progress.

## Your life

- **REQ-OV-070** A 2×2 grid of tiles: Hisaab, Activities, Journal and Career. Each tile has an icon, a name and one short line.
- **REQ-OV-071** The line on each tile is an action prompt, or a real fact from that feature. It is never an invented number.

  | Tile | Example line |
  |---|---|
  | Hisaab | "Log today's spend" |
  | Activities | "Evening run?" |
  | Journal | "How was today?" (or "Written today ✓" if there is an entry today) |
  | Career | "1 interview Fri" (from real data), or "Track an application" |

- **REQ-OV-072** Each tile opens its feature. "More ›" opens the More tab.

## Achievements system (new)

Who awards badges: **the app itself, on the device.** There is no admin and no server. Each badge is a rule over data the student already enters. Progress is recomputed from that data, so it can't be faked by editing a counter, and it stays correct if the data changes.

- **REQ-ACH-001** Badge definitions live in one pure module, `mobile/src/features/achievements/model.ts`. Each definition has:
  - `id`, `name`, `icon`, `description`, `target`
  - `progress(data) => number`, a pure function of provider data
- **REQ-ACH-002** A badge is unlocked when `progress >= target`. The first unlock time is stored per account in AsyncStorage (`kaivo.achievements.v1.<owner>`), so "Latest win" has a stable order.
- **REQ-ACH-003** Once unlocked, a badge stays unlocked even if the data later drops below the target (for example, a deadline is deleted).
- **REQ-ACH-004** The first set of badges:

  | id | Name | Rule | Target |
  |---|---|---|---|
  | `deadline-hero` | Deadline hero | deadlines marked done before their due time | 8 |
  | `first-interview` | First interview | career applications that reached the Interview stage | 1 |
  | `journal-writer` | Journal writer | journal entries | 10 |
  | `club-member` | Joined a club | clubs joined | 1 |
  | `distance-50` | 50 km | total distance of recorded activities | 50 km |
  | `money-keeper` | Money keeper | Hisaab expenses logged | 30 |
  | `exam-ready` | Exam ready | exams added to the datesheet | 5 |
  | `cv-ready` | CV ready | CVs created | 1 |

  - There are no streak badges.
  - Before building, confirm that each rule's data exists in its provider, and drop any badge whose data isn't available.
- **REQ-ACH-005** When a badge unlocks while the app is open, show a short in-app toast ("Badge unlocked: Deadline hero"). Badges unlocked on first run (backfill) are recorded without any toasts.
- **REQ-ACH-006** No badge is linked to money amounts. Badges count actions only, never rupees.

### Achievements screen

- **REQ-ACH-030** A new route, `/achievements`, shows a grid of all badges with their name, description and progress (`current/target`, plus a bar). Unlocked badges show the unlock date.
- **REQ-ACH-031** It is reachable from Overview (see REQ-OV-062) and from the Profile screen (spec 027).

## Acceptance

| ID | Scenario | Expected |
|---|---|---|
| AC-01 | Student with classes, open deadlines, an exam and a club event today | Every section shows real data, in the mockup's order |
| AC-02 | New account with no data | Greeting, "Add your timetable", Ask Kaivo, "Your first badge is close" card and Your life. No empty frames. |
| AC-03 | Class running now | Ticket stub shows "NOW"; when the class ends, the ticket moves to the next class within a minute |
| AC-04 | No teacher or room saved | Those fields are absent with no gaps |
| AC-05 | 8th deadline marked done on time | "Deadline hero" unlocks, a toast shows once, and it becomes Latest win |
| AC-06 | That deadline is then deleted | The badge stays unlocked |
| AC-07 | Screen reader | Ticket reads "Next class Calculus I, in 25 minutes, room B-12, open" |
| AC-08 | Gates | `npx tsc --noEmit` is clean, lint shows only the 2 known errors, `npm test` passes, and there are new unit tests for every badge rule and for the "Later this week" filter |

## Out of scope

- Server-side or shared (leaderboard) achievements.
- Streaks.
- Notification centre changes. Delete and clear all are already done separately.
