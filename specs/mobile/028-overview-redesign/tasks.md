# 028 Overview redesign: tasks

These tasks implement [requirements.md](requirements.md). The approved mockup is [overview-v11.png](overview-v11.png), and it was later changed: the top section is the v10 ticket (greeting, then a ticket with a dark body and a gold stub). There is no date or month block and no subtitle line.

## Global constraints (apply to every task)

**Project setup**
- The app is in `mobile/`: Expo SDK 57, Expo Router with typed routes, React Compiler on.
- New routes need `as never` on push until the typed routes are regenerated.

**Code rules**
- Avoid `useMemo` with complex dependency arrays. Never call `Date.now()` during render; use `usePlannerClock` (the clock refreshes at least once a minute, REQ-OV-003).
- Use only theme tokens through `useStudyTheme()`, and the primitives in `src/components/ui.tsx`.
- Every control has an accessible label and a touch target of at least 44 pt. Support the light and dark themes and large text.

**What the Overview shows**
- REQ-OV-002: a section with no data is hidden, and nothing is invented.
- REQ-OV-006: no streak counters, no "safe today" / "active days" / focus stat cards, no round shortcuts, no date or month block, no subtitle line.
- Spec 030 (a later task) will make the Overview silent offline. For now, don't add any new error notices to the Overview.

**Achievements**
- Achievements come from `useAchievements()` in `src/features/achievements/provider.tsx`, built in spec 027. It returns `{ready, earned:[{badge,unlockedAt}], latest, next:{badge,current,target}|null, newlyUnlocked, acknowledge}`.
- The badges are: cv-ready, first-exam, exam-ready(5), club-member, first-interview, first-5k(5000 m), distance-50(50000 m), journal-writer(10), money-keeper(30).
- There are no streaks.

**Gates and git**
- `npx tsc --noEmit` is clean.
- `npx expo lint` shows only 2 known errors (in `offline-status.tsx` and `workout-detail.tsx`).
- `npm test` passes. The baseline is 304 tests.
- **Do NOT commit.**

## Task 1: Pure Overview selectors and tests

Create `mobile/src/features/overview/select.ts`, with pure functions and no React, and unit tests in `mobile/tests/`.

**Next class**
- `nextClass(occurrences, now, zone)` → `{occurrence, label:'NEXT CLASS'|'TOMORROW'|weekday, minutesUntil, running:boolean} | null`.
- Rule (REQ-OV-020): the next class occurrence today that has not ended. Otherwise, the first class of the next class day.

**Keep an eye on**
- `keepAnEye({deadlines, exams, clubEvents, now, zone})` → `{exam?, dueTonight?, club?}`.
- Exam: the next exam with its days left, plus the 7-bar fill (REQ-OV-040).
- Due tonight: the earliest open deadline due today.
- Club: today's next club event.

**Later this week**
- `laterThisWeek(items, now, zone, exclude:Set<string>)` → up to 3 open deadlines and exams due after today and within 7 days, sorted by due time.
- It leaves out the ids already shown in "Keep an eye on".
- Each item gets a tone: `'danger'` for 3 days or fewer, `'amber'` for 4–5 days, `'focus'` for 6–7 days (REQ-OV-050..052).

**Helpers**
- `greeting(now, zone)`: morning before 12:00, afternoon from 12:00 to 16:59, evening from 17:00.
- `dueLabel(due, zone)`: a due time of exactly 12:00 AM shows as the previous day at 11:59 PM, e.g. "Sun night · 11:59 PM", matching spec 031 REQ-LMS-005.

Find the real types for occurrences, deadlines and club events in the planner, courses and clubs features.

## Task 2: Overview screen rewrite (REQ-OV-001..072)

Rewrite `mobile/src/app/overview.tsx` using the Task 1 selectors. Sections, top to bottom:

1. **Header:** the Kaivo mark, the bell (which opens `/notifications`), and the avatar (which opens `/profile`).

2. **Greeting:** one line, "Good afternoon, `<first name>`.", with the name in the focus colour.

3. **Ticket card** (REQ-OV-021..024):
   - Left side, on the accent colour:
     - "NEXT CLASS · `<code>`"
     - the course name, up to 2 lines
     - the teacher, if set
     - TIME / ROOM / ENDS, with each field removed when its value is empty
   - Gold stub on the right:
     - "IN `<n>` MIN" or "IN `<h>`H `<m>`M", or "NOW" while the class is running
     - an "Open ›" pill
   - A dashed divider with two semicircle notches separates the two parts.
   - Tapping it opens `/class-editor` with the id and date.
   - When there are no classes, show a light card instead: "Add your timetable", with Import photo (`/timetable-import`) and Add class.
   - Screen reader label: "Next class X, in N minutes, room R, open".

4. **Ask Kaivo bar:** a pill with a gold border and the text "Ask Kaivo: plan my evening…". It opens `/ai-planner`. The mic button opens `/ai-planner` with a voice param if supported, and otherwise does the same as the text.

5. **Keep an eye on:** a bento with three tiles:
   - Exam: tall, gold tint. Shows the days left, the 7 bars, the course, type, date, time and venue, and a "Revise with AI ✦" chip that opens `/ai-planner` with the exam as context.
   - Due tonight.
   - Club: mint.

   A tile with no data is hidden, and the remaining tiles take the full width. If all three are empty, the whole section is hidden. "Classroom ›" opens `/classroom`.

6. **Later this week:** rows with a day column (weekday abbreviation and day number), and a card with a coloured left border, the title, the detail and the days left. Tapping a row opens `/deadline-editor`. "Deadlines ›" opens the deadlines list.

7. **Achievements** (REQ-OV-060..063):
   - A "LATEST WIN" card with a gold gradient: the medal and badge icon, the name and the reason.
   - On the same card: "Next: X", with a progress bar and current/target, using `next`.
   - Below it, a shelf of up to 6 badge icons. Unlocked badges come first and are coloured; locked badges are grey at 35% opacity.
   - Tapping the shelf or "See all ›" opens `/achievements`.
   - With no unlocked badges, the card shows "Your first badge is close" and the progress of `next`.

8. **Your life:** a 2×2 grid of tiles, each with an action prompt or a real fact. Never an invented number.

   | Tile | Line | Opens |
   |---|---|---|
   | Hisaab | "Log today's spend" | Hisaab |
   | Activities | "Evening run?" | Activities |
   | Journal | "How was today?", or "Written today ✓" if there is an entry today | Journal |
   | Career | "N interview(s) <day>" from real data, or "Track an application" | Career |

   "More ›" opens the More tab.

**Rules**
- Split the sections into components under `src/features/overview/`. Keep `overview.tsx` small.
- Remove the old smart cards and round shortcuts.

## Task 3: Achievements screen and unlock toast (REQ-ACH-005, REQ-ACH-030/031)

**Achievements screen**
- NEW route `mobile/src/app/achievements.tsx`.
- A grid of all badges, each with its name, description and progress (current/target plus a bar). Unlocked badges also show the unlock date.
- Register it in `_layout.tsx`.

**Profile link**
- Make Profile's Achievements row tappable, opening `/achievements`, as REQ-ACH-031 asks.

**Unlock toast**
- When `newlyUnlocked` is not empty while the app is open, show a short in-app toast once: "Badge unlocked: `<name>`". Then call `acknowledge()`.
- Mount it in one place (the Overview or a single top-level host) so it never shows twice.
- Backfill unlocks never toast.
- The toast must be accessible: a live region, and no blocking the UI.
