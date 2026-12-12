# 031 LMS connect: tasks (demo round)

These tasks implement the demo described in [architecture.md](architecture.md). The look comes from [lms-preview.png](lms-preview.png) and [teacher-preview.png](teacher-preview.png). Do not copy the names, codes or the "SHU" text from the previews.

**Not in this round:** the calendar link, web services, any backend. Do not write code or stubs for them.

**Minimum for the university visit: Tasks 1–7.** Task 8 is the rehearsal.

## Global constraints (apply to every task)

**Project setup**
- The app is in `mobile/`: Expo SDK 57, Expo Router with typed routes, React Compiler on.
- Read the installed version's docs or types before using an Expo API.
- New routes need `as never` on push until the typed routes are regenerated.
- No new packages. `expo-print`, `expo-sharing`, `expo-file-system`, `expo-document-picker` and `expo-image-picker` are already in use.

**Code rules**
- Avoid `useMemo` with complex dependency arrays. Never call `Date.now()` during render; use `usePlannerClock`.
- Use only theme tokens through `useStudyTheme()`, and the primitives in `src/components/ui.tsx`.
- Every control has an accessible label and a touch target of at least 44 pt. Support light and dark themes and large text.
- Keep tested logic in pure `.ts` files with relative `.ts` imports and no React Native imports, so `node --test` can load them.

**Look**
- Follow [ui-guide.md](ui-guide.md) and its picture. It wins over the first previews and over any screen layout written below.

**The source interface**
- Screens use only `useLms()`, the types in `features/lms/types.ts` and the pure helpers in `features/lms/`. They never import from `features/lms/demo/` and never test `source.id`. Only the provider creates `DemoSource`.

**Isolation**
- `features/lms` and `app/lms` never import the planner, courses, achievements, insights, notifications or AI providers, `lib/offline` or `lib/supabase`. Pure helpers from `features/planner/time.ts` and `overview/select.ts`, and the clock hook in `planner/clock.ts`, are allowed.
- No `fetch`, no URL, no LMS host name.
- No device notification is scheduled.

**Honesty**
- **No "Demo data" bar or label at the top of any screen** (owner decision, 2026-12-12; it replaces every mention of the bar below and in the pictures). The demo is still named where it matters: on the start page, in the options menu, and in the confirmation after submitting or publishing.
- The options (Leave University LMS, Reset demo, Remove demo) open from a small "more" button beside the title on the student home and the teacher home only.
- Never say that something reached a real LMS.
- People, courses and codes are invented. The place is "Demo University".
- Show no grades and no scores.

**Gates and git**
- `npx tsc --noEmit` is clean.
- `npx expo lint` shows only 2 known errors (in `offline-status.tsx` and `workout-detail.tsx`).
- `npm test` passes. The baseline is 369 tests.
- No gradle build. No migration.
- **Do NOT commit.**

## Task 1: Types, interface and pure demo logic

**NEW `mobile/src/features/lms/types.ts`**

```ts
export type LmsView = 'learn' | 'teach';
export type LmsItemType = 'material' | 'link' | 'notice' | 'assignment' | 'project' | 'quiz';
export type LmsWorkStatus = 'none' | 'not-open' | 'todo' | 'in-progress' | 'submitted' | 'late' | 'closed';
export type LmsPublishStatus = 'draft' | 'scheduled' | 'live' | 'closed';
export type FileKind = 'pdf' | 'docx' | 'pptx' | 'jpg' | 'png' | 'zip' | 'cpp';
export type Picked = { uri: string; name: string; size: number };
export type SlidePage = { title: string; lines: string[] };
export type LmsFile = { id: string; name: string; pages: SlidePage[]; downloaded: boolean };
export type LmsCourse = { id: string; view: LmsView; code: string; name: string; part: 'Theory' | 'Lab' | null;
  section: string; teacher: string; week: number; weeks: number; dueCount: number; nextDue: number | null; students: number | null };
export type LmsItem = { id: string; courseId: string; week: number; type: LmsItemType; title: string; note: string;
  opens: number | null; due: number | null; status: LmsWorkStatus; published: LmsPublishStatus;
  file: LmsFile | null; attachment: Picked | null; marks: number | null; fileTypes: FileKind[]; maxBytes: number;
  allowLate: boolean; group: string | null; quiz: { minutes: number; questions: number } | null;
  submission: { at: number; files: { name: string; size: number }[] } | null };
export type LmsWeek = { n: number; start: string; end: string; items: LmsItem[] };
export type Question = { id: string; kind: 'choice' | 'truefalse' | 'short'; text: string; options: string[];
  correct: string; marks: number; reviewed: boolean };
export type AttemptQuestion = Omit<Question, 'correct' | 'reviewed'>;
export type Attempt = { id: string; itemId: string; startedAt: number; endsAt: number; answers: Record<string, string>;
  finishedAt: number | null; questions: AttemptQuestion[] };
export type LmsDraft = { id: string; type: 'assignment' | 'project' | 'quiz'; courseId: string; week: number; title: string;
  note: string; attachment: Picked | null; opens: number | null; due: number | null; marks: number | null; fileTypes: FileKind[];
  allowLate: boolean; notify: boolean; group: string | null; minutes: number | null; questions: Question[]; updatedAt: number };
```

Week 0 is General. `correct` never appears in an `Attempt`.

**The interface, in the same file**

```ts
export interface LmsSource {
  readonly id: string;
  readonly badge: string | null;   // 'Demo data'
  readonly place: string;          // 'Demo University'
  readonly sentLine: string;       // 'Submitted in the demo. Nothing was sent to a real LMS.'
  readonly publishedLine: string;  // 'Published in the demo.'
  readonly reminderLine: string;   // 'Not scheduled in the demo.'
  readonly suggestLine: string;    // see Task 7
  readonly views: readonly LmsView[];
  readonly can: { files: boolean; submit: boolean; quiz: boolean; create: boolean };
  subscribe(listener: () => void): () => void;
  courses(view: LmsView): Promise<LmsCourse[]>;
  course(id: string, view: LmsView): Promise<{ course: LmsCourse; weeks: LmsWeek[] }>;
  item(id: string, view: LmsView): Promise<LmsItem>;
  download(itemId: string): Promise<void>;
  removeDownload(itemId: string): Promise<void>;
  pdf(itemId: string): Promise<string>;                        // local file uri
  submit(itemId: string, files: Picked[], operation: string): Promise<void>;
  startAttempt(itemId: string): Promise<Attempt>;              // returns the open attempt if there is one
  attempt(itemId: string): Promise<Attempt | null>;
  saveAnswers(attemptId: string, answers: Record<string, string>): Promise<void>;
  finishAttempt(attemptId: string): Promise<void>;
  recent(): Promise<LmsItem[]>;                                // published items, newest first
  drafts(): Promise<LmsDraft[]>;
  saveDraft(draft: LmsDraft): Promise<void>;
  deleteDraft(id: string): Promise<void>;
  publish(draft: LmsDraft, operation: string): Promise<LmsItem>;
  groups(courseId: string): Promise<string[]>;
  suggestQuestions(courseId: string, week: number): Promise<Question[]>;
}
```

**NEW `mobile/src/features/lms/demo/model.ts`** (pure)
- `DemoState`: `{version:1, owner, startedAt, view, items, submissions, attempts, drafts, downloads, operations}`. Provide `emptyDemo(owner, now)` and `parseDemo(raw, owner)`. Corrupt data, another owner or an unknown version returns `null`, meaning "demo is off". It never throws.
- `workStatus(item, submission, attempt, now)`, first match wins:
  1. materials, links and notices → `none`
  2. submitted at or before due → `submitted`; after due → `late`
  3. open attempt → `in-progress`
  4. before `opens` → `not-open`
  5. past due and not `allowLate` → `closed`
  6. otherwise `todo`
- `publishStatus(item, now)`: draft, scheduled (before `opens`), live, closed.
- `visibleTo(view, item, group)`: students never see drafts or another group's project. A scheduled item is visible to students as `not-open`.
- Reducers: `applySubmit`, `applyStart`, `applyAnswers`, `applyFinish`, `applyPublish`, `applyDraft`, `applyDeleteDraft`. Submit and publish record the operation id; the same id twice changes nothing.
- One attempt per quiz: `endsAt` is `startedAt + minutes`, or the due time if that is earlier. Answers after `endsAt` are refused. An attempt past `endsAt` counts as finished with the last saved answers.

**NEW `mobile/src/features/lms/validate.ts`** (pure)
- `validateFiles(files, item)`: 1 to 5 files, allowed extension, not empty, total at most `maxBytes` (demo value 10 MB). Returns a sentence, for example "Only PDF and DOCX files are accepted."
- `validateDraft(draft, now)` returns errors by field:
  - title 1–160; note up to 5000
  - due is required, after `opens` and after now
  - marks empty or 1–1000
  - an assignment or project needs at least one file type
  - a project needs a group or "Everyone" (`null`)
  - a quiz needs 1–180 minutes and 1–50 questions
- `validateQuestion(q)`:
  - text 1–500, marks 1–100
  - choice: 2–6 different, non-empty options, and `correct` is one of them
  - true/false: `True` or `False`
  - short answer: an expected answer

**Tests:** `mobile/tests/lms-demo-model.test.ts` and `mobile/tests/lms-validate.test.ts`. Cover every status, each time boundary, double submit, double publish, resuming and expiring an attempt, group visibility, corrupt storage and another owner.

**Acceptance:** no React import; no screen yet; the rest of the app is unchanged.

## Task 2: Demo source, storage, connect screen and entry points

**Content: NEW `features/lms/demo/seed.ts`** (pure)
- `seed(startedAt, zone)` returns courses and weeks. There are 15 weeks, and week 14 contains `startedAt`.
- Student courses (6), all invented: CS-110 Programming Fundamentals (Theory), CS-110 Programming Fundamentals (Lab), PH-120 Applied Physics, SE-130 Software Engineering, MG-105 Principles of Management, IT-101 Computing Essentials.
- Teacher courses (3): CS-110 Theory, CS-110 Lab and IT-101. They share ids with the student's courses, so publishing reaches the student view.
- Teachers: "Teacher A" to "Teacher D". Use these plain labels, not invented personal names, because an invented name can still match a real teacher.
- Content:
  - an outline and a notice in General for each course
  - slides of 5–8 short original pages in at least 6 places, and something in week 14 of every course
  - 4 assignments, 1 project and 2 quizzes, spread over due soon, submitted, closed and not open
  - at least one due at exactly 00:00
  - one quiz with all three question types
- Groups for each course: Group A, B and C. The demo student is in Group A.

**Source: NEW `features/lms/demo/source.ts`**
- Implements `LmsSource`. State lives in `studypilot.lms.demo.v1.<owner>` in AsyncStorage.
- The source receives its storage, file functions, clock and id function as parameters, so tests can run it without a phone.
- Writes run one at a time. Publish the new state to listeners only after it is saved.
- Copy attachments to `documentDirectory/lms-demo/<owner>/<uuid>-<safe name>`. If saving fails, delete the copy.
- `pdf()` builds simple HTML from the pages, with all text escaped, and prints it with `expo-print`. Follow `features/cv/export.ts`, including its check for a missing native module.

**Provider: NEW `features/lms/provider.tsx`** and **NEW `src/app/lms/_layout.tsx`**
- Mount `LmsProvider` only in `app/lms/_layout.tsx`, like `activities/_layout.tsx`. Do not add it to the root provider tree.
- `useLms()` returns `{source: LmsSource | null, ready, view, startDemo, reset, remove}`. The owner comes from `useFoundation()`; a changed owner remounts it.
- The layout draws a bar above the stack when `source.badge` is set: the text "Demo data · Student" or "Demo data · Teacher", and an options button with "Reset demo" and "Remove demo". Each is one tap plus one confirmation. There is no way to switch sides anywhere in the app (see "One account, one side"). The bar stays visible on every screen.
- The view is fixed for the account. `useLms()` has no `setView`. A teach route opened in the student demo, or a learn route in the teacher demo, redirects to that side's home.

**One account, one side** (owner decision, 2026-12-12)
- A teacher account only ever sees the teacher demo; a student account only ever sees the student demo.
- The role comes from 032. Until it exists, the connect page asks once and the answer is stored with the account's demo; it can change only through "Remove demo". `demoViewFor(role)` is the single place that decides, so 032 only has to pass the role in.
- So that a teacher account's work reaches a student account **on the same phone**, storage is split. The pure model still works on one combined `DemoState`.
  - `studypilot.lms.demo.shared.v1` (this phone, all accounts): published items, their question banks and attachments in `lms-demo/shared/`. Each entry records the publishing owner id. It survives sign-out.
  - `studypilot.lms.demo.v1.<owner>` (this account): view, drafts, submissions, attempts, downloads and operations.
- A student account never receives `correct`, another account's submissions, or a draft.
- Reset or Remove in the teacher demo also clears what that account published. In the student demo it clears only the student's own work. Deleting the Kaivo account removes everything that account published.
- Two different phones do not share anything: that would need a server, which is not in this round.

**Connect: NEW `src/app/lms/index.tsx`**
- With a source, redirect to `/lms/courses` or `/lms/teach` by view.
- Without one, show "University LMS", the sentence "Connecting to your university's LMS is not available yet.", and two cards: "Student demo" (courses, slides, submit, quizzes) and "Teacher demo" (create assignments, projects and quizzes). `startDemo(view)` opens the chosen one. Both share one demo state, so what the teacher demo publishes is in the student demo. Once 032 adds roles, the role picks the demo and only that card shows; keep the choice in one function, `demoViewFor(role)`, which returns `null` (ask) until then. Under the cards: "Uses made-up courses on this phone. Nothing is sent to any university."

**Entry points**
- Register `<Stack.Screen name="lms"/>` in the protected block of `src/app/_layout.tsx`. That file and `settings.tsx` have uncommitted work; change only what is listed here.
- Settings → Study: a row "University LMS" that opens `/lms`.
- Classroom: a full-width row "University LMS" below the tiles. The tiles are unchanged.

**Sign-out:** in `finishCleanup` (`features/foundation/provider.tsx`), delete `lms-demo/<owner>`. A failure must not block sign-out. The stored document is already removed there by its key name.

**Tests**
- `mobile/tests/lms-seed.test.ts`: unique ids; correct dates for several start days and zones; a 00:00 item exists; every course has week 14 content.
- `mobile/tests/lms-isolation.test.ts`: read every file under `features/lms` and `app/lms` and fail on a forbidden import, `fetch(`, `http://`, `https://` or `shu.edu`.

**Acceptance**
- Off by default. Start the demo, restart the app, and the state is still there.
- Remove deletes the key and the folder, and returns to the connect screen.
- Everything works in airplane mode.

## Task 3: Student courses, course page and task detail

**NEW `src/app/lms/courses.tsx`**
- Title "My courses". Chips: All N, Due this week, Labs.
- Each card: code badge, name, a "LAB" chip, teacher and "Week N", and on the right "N due" with the nearest day, or "All clear ✓".

**NEW `src/app/lms/course/[id].tsx`**
- Dark header: code and "WEEK 14 OF 15", name, teacher and section. Chips open the outline and the notices.
- The current week is open at the top, with its dates and "This week". Earlier weeks are collapsed rows with a summary ("2 files · 1 task ✓"). Empty weeks are hidden. General is last.
- Each row has a type icon, the title, one detail line and a status: "3 days", "Submitted ✓", "Late", "Opens Mon" or "Closed". Use the danger tone only for "Closed" and for one day or less.

**NEW `src/app/lms/item/[id].tsx`**
- Title and type; a large countdown ("3 days left · due Sunday night"); Opened, Due, Type and Status; the teacher's note; the attachment, if any.
- "Reminders: 1 day before · 3 hours before", with `source.reminderLine`.
- The main button depends on the state: Submit work, Submit again (until due), Start quiz, Continue quiz. It is disabled, with a reason, when the item is not open or closed.
- Submitted work shows the time, the file names and `source.sentLine`.

**Dates:** follow the rules in `overview/select.ts`. 00:00 reads as 11:59 PM of the previous day everywhere.

**Tests:** put the week summary, countdown text, button rules and course filters in `features/lms/view.ts`, with `mobile/tests/lms-view.test.ts`. Include the 00:00 boundary and a change of zone.

**Acceptance:** a wrong or deleted id shows a calm "Not available" screen with a way back, never a crash.

## Task 4: Slides viewer and downloads

**NEW `src/app/lms/slides/[id].tsx`**
- Native pages from `file.pages`: one slide per page, swipe or Previous/Next, "3 of 8". Large text scrolls inside a slide and is never cut.
- Actions: "Download for offline" or "Remove download", and "Share PDF", which calls `source.pdf()` and opens the share sheet.
- If PDF printing is missing on this build, hide both actions and keep the viewer.

**Course page:** downloaded files show a check mark. A course with downloads offers "Downloads · N files" with "Remove all".

**Rules:** a download saves the PDF in the demo folder. Never say that a file is saved until it is. Delete temporary PDFs after sharing.

**Tests:** HTML escaping and file-name cleaning, as pure functions in `features/lms/demo/pdf-html.ts`.

**Acceptance:** slides download, open in airplane mode after a restart, and share as a readable PDF.

## Task 5: Submit work and take a quiz

**NEW `src/app/lms/submit/[id].tsx`** (assignment and project)
1. Add files: choose a file, take a photo, or choose a photo. "Make a PDF" combines the photos into one PDF. There is no Drive button; the system file picker covers Drive where it is installed.
2. Show each file with its size and a remove button. Show the accepted types and the size limit. Check with `validateFiles`.
3. Confirm: "Submit 1 file for Assignment 3?" A project names the group. A late submission says so.
4. Show the result with `source.sentLine`, then return to the item.

- Permission denied: explain, and keep the other ways to add a file.
- Create the operation id once per confirmation and reuse it when retrying.

**NEW `src/app/lms/quiz/[id].tsx`**
- Start page: number of questions, time limit, one attempt. "Start" begins the timer.
- One question per page with a question list. Choice and true/false are radio options; a short answer is a text field.
- The time left is always visible. Compute it from `endsAt`, not from a counter. Announce 5 minutes and 1 minute to the screen reader.
- Save after each choice, and 800 ms after typing stops. Show "Saved". Also save when leaving the screen or the app.
- Leaving asks first and says that the timer keeps running. Reopening continues the attempt.
- Finish shows how many are unanswered, then confirms. When time ends, the saved answers are submitted automatically, also if the app was closed.
- The result shows "Submitted ✓ · 5 of 5 answered". No score and no correct answers.

**Tests:** extend the Task 1 tests with answers saved at the last second, an app that reopens after `endsAt`, and a failed save that keeps the previous state.

**Acceptance:** both flows work from start to finish in airplane mode, and the course page status updates without a manual refresh.

## Task 5b: Date and time dropdowns for the whole app

Owner rule (2026-12-12): day, month, year and time are always chosen from dropdowns, in every screen.

- Change the shared `mobile/src/components/date-time-picker.tsx`, so the screens that already use it follow the rule without their own changes. Keep its props and its value formats (`YYYY-MM-DD`, `HH:MM`).
- Date: day, month and year dropdowns. The day list follows the month and year; a day that no longer exists moves to the last day of the month. Optional dates can still be cleared.
- Time: hour, minute and AM/PM dropdowns. Minutes are 00, 05 ... 55 and 59; a stored value outside that list is kept and shown.
- Year range: a prop, with a default of last year to five years ahead. Check each caller (for example past dates in the journal) and pass a wider range where it is needed.
- Replace the typed "HH:MM" field in `features/wellness/plan-cards.tsx`. Search the app for any other typed date or time and replace it; list what was found.
- Pure helpers (days in a month, 12-hour conversion, clamping) with tests, including leap years, 12 AM and 12 PM.
- Each dropdown is at least 44 pt high, has a label, and reads its value to the screen reader.

## Task 6: Teacher home, and create an assignment or project

Dates: use `DateTimePickerField` from `components/date-time-picker.tsx` for opens and due (title "When is it due?"). Pass no `banner`, and the planner clock as `now`, and convert with the study timezone. Add a browser test that uses it. The same applies to Task 7.

**NEW `src/app/lms/teach.tsx`**
- Greeting with the profile's first name.
- "Create for a class": assignment, quiz or project.
- "My classes": name, code and section, number of students, and a + that starts a new item for that class.
- "Recently published": type icon, due or opens line, and Live, Scheduled, Draft or Closed. A draft opens for editing. A published item opens read-only.
- The note: "Checking submissions and grading stay on the LMS website."

**NEW `src/app/lms/create.tsx`** (params: `type`, `course`, `draft`)
- Type switch: Assignment, Quiz, Project. Quiz goes to `/lms/create-quiz` with the shared fields. Until Task 7 is done, leave Quiz out of the switch.
- Fields: title, instructions, attachment (file or photo), class, week, opens, due, marks, accepted file types, late submissions, "Notify students now", and the group for a project.
- Defaults: the current week, opens now, due in 7 days at 23:59, 10 marks, PDF and DOCX.
- "Save draft" and "Publish". Publish checks with `validateDraft` and moves focus to the first error.
- Changes also save to the draft automatically, so closing the app or switching the view loses nothing.
- After publishing: `source.publishedLine`, with "Preview", which shows the item as a student would see it, read-only. The item appears in the student demo of any student account on this phone.
- "Notify students now" adds a notice to the course's General section in the student view. It does not create a device notification.

**Tests:** add to `lms-demo-model.test.ts`: after publishing, the student's course contains the item with the right status, due count and group; a draft never appears; a scheduled item opens at its time.

**Acceptance:** with a teacher account, create a project for Group A with an attachment. Sign out, sign in with a student account on the same phone, and submit to it. One for Group B does not appear.

## Task 7: Create a quiz and complete the loop

**NEW `src/app/lms/create-quiz.tsx`**
- Title, class, week, opens, due and time limit.
- Question cards: multiple choice, true/false and short answer. Each has text, options, the correct answer and marks. Add, edit, move up or down, and delete.
- "Add sample questions from Week N slides" calls `source.suggestQuestions`. `source.suggestLine` in the demo: "These are ready-made sample questions. In the real version Kaivo AI would suggest them."
- Added questions start with `reviewed: false` and show "Review". Each one must be opened or confirmed before publishing.
- Preview shows the quiz as a student sees it, without starting an attempt.
- "Publish · N questions" checks every question.

**Content:** three to five sample questions for the week 13 and 14 slides of each teacher course. For other weeks, say that there are none.

**Tests:** sample questions pass `validateQuestion`; the preview and the attempt never contain `correct`; an unreviewed question blocks publishing.

**Acceptance:** the full loop on one phone: create a quiz with all three types in a teacher account, publish, sign in as a student account, start it, close the app in the middle, continue, finish, and see "Submitted ✓".

## Task 8: Rehearsal and checks

**Automated**
- `mobile/tests/lms-source.test.ts`: run the full student and teacher flow against `DemoSource` with in-memory storage and files.
- A fake source with every `can` value false and `badge: null`: the button rules in `view.ts` offer nothing the source cannot do.

**By hand** (in a browser or a development build; say which)
- Student: course → slides → submit → quiz. Teacher: assignment, project, quiz. The loop. Reset. Remove.
- Airplane mode, app closed in the middle of a quiz, double tap on Submit and Publish, light and dark, 200% text, screen reader.
- Before and after a full demo run, these are identical: planner document, pending sync changes, achievements, scheduled reminders, Overview.

**Visit checklist for the owner** (put it in the task report, not in a new file)
1. Install the approved build. Prepare two accounts, one teacher and one student, and sign in to both once while online.
2. On the day of the visit, reset in the teacher account first, then in the student account.
3. Order: teacher account: create a quiz and publish it. Sign out, sign in as the student account: courses → slides → submit → take that quiz. Signing in needs internet; the demo itself does not.
4. Say plainly that the data is invented, and that SHU needs to enable web services and install a plugin.

**Acceptance:** all gates pass. Report what was checked on a real phone and what was not.

## Task 9: Teacher and student on different phones (class code)

Owner, 2026-12-12: the demo will run on two or three phones. This adds the one server part of the demo. Build it after Tasks 5 to 7 are in place; the database part can be built first.

**Behaviour**
- Teacher home shows "Class code 482 913". The code is made the first time the teacher opens it or publishes while online.
- Student: "Join a class" on the home page, enter the 6 digits, and what that teacher published appears, also items published later. One class at a time; leaving it removes its items and the student's work on them.
- The student app checks when the LMS opens, when it returns to the front, on pull to refresh, and every 15 seconds while an LMS screen is open and online.
- Everything keeps working without internet. Publishing offline is saved and sent later; the teacher sees "Will reach students when you're online". The same phone still works without a code.
- Only published items travel: title, instructions, dates, type, marks, group, quiz questions without the correct answers. Attachments and student work never leave the phone; an item with an attachment says "File is on the teacher's phone".

**Database: NEW migration `202612120001_lms_demo.sql`** (the owner pushes it)
- Two tables, RLS on with no direct access; only functions with a fixed `search_path` and the existing account check, granted to `authenticated`.
- Functions: create or get my code; save one item; remove my items; read items by code (since a version).
- Limits: one class per account, 50 items per class, 32 KB per item, checked shape and lengths, at most 30 wrong codes an hour per account. A class and its items expire 14 days after the last use. Account deletion removes them.
- The teacher's name or email is never returned.
- Correct answers are refused by the server as well as removed by the app.

**Isolation rule:** the network is allowed in one file only, `features/lms/demo/class-link.ts`. Extend the isolation test to allow exactly that file.
