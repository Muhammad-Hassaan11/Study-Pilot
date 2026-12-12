# 031 LMS connect: architecture

Status: 12 Dec 2026. Covers [requirements.md](requirements.md) and the build order shared with [032](../032-role-based-app/execution.md). The work to build is in [tasks.md](tasks.md).

## 1. Decisions in short

1. **This round is demo only (owner, 12 Dec 2026).** Kaivo ships the complete student and teacher LMS experience on invented data. It connects to no LMS. Calendar-URL Phase A is deferred too.
2. **Screens talk to one interface, `LmsSource`.** `DemoSource` is the only implementation now. Real sources plug in later behind the same interface.
3. **The demo is isolated.** It never touches the planner, sync engine, reminders, achievements, insights or AI. The one use of Supabase is the class code (Task 9): what a teacher publishes goes to Kaivo's server without answers, so students with the code can see it. Attachments and student work stay on the phone.
4. **No new native package for 031, and one migration:** `202612120001_lms_demo.sql` for the class code (Task 9).
5. **When the calendar feed is built, the phone fetches it, not the server** (section 5). This overrides REQ-LMS-002 ("and in Supabase") and REQ-LMS-003 (Edge Function).
6. **The role chosen in Kaivo never grants LMS rights.** Each course carries its own `view` (`learn` or `teach`), supplied by the source.

## 2. Shared build order (031 and 032)

| Step | Work | Depends on | State when done |
|---|---|---|---|
| 1 | **031 demo**, tasks 1–8 | Nothing in 032 | Built, and can be verified on a phone with no outside party |
| 2 | **032 Milestone 1**: roles, hubs, onboarding, new sign-in look, still Google only | Owner pushes one migration | Built, and can be verified after the push |
| 3 | **032 Milestone 2**: access gate, Microsoft, email | Owner's dashboard, Entra and SMTP setup | Built and tested locally; live sign-in unverified until the setup exists |
| 4 | **032 Milestone 3**: meetings, follow-ups, conferences | Step 2 and one migration | Built, and can be verified after the push |
| 5 | 031 calendar source | Owner lifts the demo-only decision; a real export to test with | Not scheduled |
| 6 | 031 web-service source (student) | SHU IT enables web services | **Do not build yet** |
| 7 | 031 real teacher publishing | Step 6 and an SHU-installed plugin | **Do not build yet** |

032's auth and role work does **not** have to land before 031. The demo has its own Student/Teacher switch, so one phone shows both sides whatever the profile role is. 032 later only decides who sees the entry point (professionals do not).

030 stays on hold. 031 and 032 must not contradict it: no red box for a network problem, nothing about being offline on the Overview.

### Minimum for the university visit

Tasks 1–7 make every flow usable. Task 8 is the rehearsal. If time runs short, cut in this order: download management (Task 4), project groups (Task 6), sample questions (Task 7). Do not cut isolation, the label or reset.

**A phone build is needed.** The demo adds only JavaScript, but the project has no over-the-air updates (`expo-updates` is not installed), and the native code from 029 has not been confirmed to compile. Either the owner approves a release APK build before the visit, or the demo runs from a development build attached to a laptop, which is fragile in a meeting. Allow time for fixing 029 compile errors in that first build.

## 3. The `LmsSource` interface

```
app/lms/* screens ──► useLms() ──► LmsSource
                                     ├─ DemoSource     (now)       local store + invented content
                                     ├─ CalendarSource (deferred)  read-only deadlines
                                     └─ MoodleSource   (blocked)   web services
```

- The source states what it can do (`can.files`, `can.submit`, `can.quiz`, `can.create`) and which views it has. Screens read those values. **No screen tests `source.id`.**
- The "Demo data" label is `source.badge`, drawn by the shared LMS layout. A real source returns `null`.
- Text that depends on the source also comes from it: the place name and the line shown after submitting.
- All methods are asynchronous and can fail, as a network source would. Screens therefore already have loading, empty and failed states.
- Writes carry an operation id, so a double tap or a retry never submits or publishes twice.

What the interface does not promise: Moodle returns quiz questions as rendered HTML, not as structured options. The real quiz screen will need either strict parsing of the three simple types or the LMS page. That belongs to step 6 and is not designed for now.

### Demo data model

One JSON document per owner, `studypilot.lms.demo.v1.<owner>`, in AsyncStorage:

`{version, owner, startedAt, view, items, submissions, attempts, drafts, downloads, operations}`

- Seed content is code and is not stored. Only what the user did is stored. Reset deletes that part.
- Dates are offsets from `startedAt`, so week 14 is always the current week on the day the demo starts. A demo left on for weeks goes stale: **reset it on the morning of the visit.**
- A teacher's published item goes into `items`. The student view reads the seed plus `items`. That is the whole teacher-to-student loop, on one device.
- Attached files are copied to `documentDirectory/lms-demo/<owner>/`.
- The key name matches the existing sign-out cleanup (`studypilot.` prefix, ends with the owner). The folder needs one explicit call in `finishCleanup`.

### Isolation and honesty

| Rule | How |
|---|---|
| Not in the planner or sync | `features/lms` never imports the planner or courses providers, `lib/offline` or `lib/supabase` |
| Not counted anywhere | Achievements, insights, notifications and the Overview are not edited |
| No network, except the class code | No `fetch`, no URL and no LMS host in `features/lms` or `app/lms`. Only `features/lms/demo/class-link.ts` may use the app's Supabase client. A test enforces it |
| Visible label | "Demo data" bar on every LMS screen, including the quiz and the submit screen |
| No false claims | "Submitted in the demo. Nothing was sent to a real LMS." |
| No real people | Invented names, courses and codes. "Demo University", with no SHU name or logo inside the demo |
| Off by default | Turned on only from the connect screen |
| One tap out | "Remove demo" deletes the document and the folder |

Reminders are shown as information only ("1 day before · 3 hours before", "Not scheduled in the demo"). No device notification is created.

**Deviation from the request:** sample slides are not shipped as PDF files. The app has no in-app PDF renderer (Android's WebView cannot show a PDF), and adding one means a native package. Slides are stored as page content, drawn natively in the viewer, and turned into a real PDF on the phone with `expo-print`, which the CV builder already uses. Downloaded slides open offline and can be shared as a PDF.

## 4. Real web services (blocked: do not build)

This needs SHU IT to enable web services and mobile web services. Points to settle first, because the requirements have them wrong or open:

- **Login.** `login/token.php` checks a Moodle password. If SHU signs in through Microsoft single sign-on, it will not work, and the browser flow (`admin/tool/mobile/launch.php`) is needed. Prefer the browser flow anyway: Kaivo then never sees a university password.
- **Quiz finish.** There is no `mod_quiz_finish`. Finishing is `mod_quiz_process_attempt` with `finishattempt=1`.
- **Roles per course.** `core_enrol_get_users_courses` does not return roles, so another call is needed. Give create rights only to `editingteacher`. `manager` and the non-editing `teacher` get none.
- **Creating activities.** Stock Moodle has no web service for it. Teacher publishing needs the SHU plugin.
- The token is a bearer secret. It stays in SecureStore on the phone, under the same rules as section 5.

These points come from knowledge of Moodle, not from a test. Check them against SHU's version.

### Optional: try the real API before SHU acts

| Way | Gives | Takes |
|---|---|---|
| Local Moodle in Docker (`moodlehq/moodle-docker`) | Full control: enable services, weekly courses, all three question types, and a place to develop the plugin | About a day. Docker Desktop, about 4 GB of memory. Release builds on Android block plain HTTP, so it needs an HTTPS tunnel |
| Moodle's public demo site | A quick check of login and read calls with the published demo accounts | About an hour. Resets often, shared by everyone, no plugin. Never put real data there |

Docker is the recommended one, once SHU shows interest. It proves the code against Moodle, not against SHU's version, login or settings. Check the current state of both options before starting.

## 5. Calendar source (deferred): security and data design

### Fetch on the phone or on the server?

| | Phone | Server (as in the requirements) |
|---|---|---|
| Where the secret lives | SecureStore on one phone | Encrypted column plus a key in function secrets; every student's link in one place |
| SSRF (the server being tricked into fetching private addresses) | Not a server risk | Must be prevented |
| If Kaivo's backend leaks | No LMS links exposed | All links exposed |
| Works with the app closed | No | Yes, but device reminders are only rescheduled when the app opens, so the gain needs push as well |
| Several devices, web | Paste the link on each phone; not on web (CORS) | Once |
| Work | Small | Function, schedule, encryption, rate limit, migration |

**Ruling: phone.** The server's one real benefit does not reach the student without push. The link may also be hard to revoke: as far as known, Moodle derives it from the stored password hash and a site salt, so single sign-on users may have no way to change it. Confirm with SHU IT.

Accepted costs: updates arrive only when the app opens. Reinstalling or signing out means pasting the link again and losing "submitted" marks.

### Handling the link

- Accept only `https`, host exactly `lms.shu.edu.pk`, the default port, no user info, path exactly `/calendar/export_execute.php`, with a numeric `userid`, a hex `authtoken`, and known `preset_what` and `preset_time` values. Rebuild the URL from those parts; never fetch the pasted text.
- Store it in SecureStore with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, per owner. Never put it in AsyncStorage, Supabase, logs, `perf`, errors or AI requests. Show "Connected", never the link.
- Fetch with `expo/fetch`: `redirect: 'error'`, `credentials: 'omit'`, 15 s timeout, read as a stream and stop at 1 MB, require `text/calendar`. Replace every error with a fixed sentence, because raw errors can contain the URL.
- Delete it on disconnect and on sign-out. **Today's sign-out cleanup does not clear SecureStore, so this needs explicit code.** Account deletion is not enabled in the app yet; with this design nothing on the server needs deleting.

If a server fetch is ever chosen, it must have:
- the same allowlist on the server, DNS checked to be public, and no redirect followed
- size, time and content-type limits
- encryption with a key kept outside the database
- a table with RLS and no client `select` on the secret
- a per-user limit stored in the database (the in-memory limit in `mobile-job-page` is only a brake)
- cascade delete with the account

### Parsing untrusted iCal

- Own small parser, pure and unit-tested.
- Reject the file unless it starts with `BEGIN:VCALENDAR` and ends with `END:VCALENDAR`. An error page must never look like "no deadlines".
- Read only `VEVENT` with `UID`, `SUMMARY`, `DESCRIPTION`, `CATEGORIES`, `DTSTART` and `LAST-MODIFIED`. Ignore `RRULE`, `ATTACH`, `URL` and `VALARM`.
- Limits: 1000 events, title 160, note 2000. Strip control characters, show plain text, never HTML, never auto-link.
- Skip a bad event and keep the rest. Drop "opens" and "due to be graded" events, and events with no course.

### Data model

**LMS items are a separate read-only list, joined with planner deadlines only when displayed.** They are not written into `mobile_planner`. Why the planner and sync engine are the wrong home:

- `mobile_planner_v2_internal` rebuilds each deadline from a fixed field list, so a `source` or `uid` field is silently dropped.
- The planner has no "delete deadline" change. "Disconnect and remove" (AC-06) would not work offline.
- Every change stays in the document as a receipt. Regular syncing would keep growing it.
- A background sync racing a hand edit could raise conflicts the student must review.

Rules:

- **Key:** owner, host and event UID. The same event always updates the same row.
- **User state is separate:** `{submittedAt, hiddenAt, reminders, courseId}` per UID. Sync never writes it, so it cannot overwrite the student.
- **Manual deadlines are never changed.** If one has the same course, the same normalised title and the same effective day, show only the manual one, tagged "Also on LMS". If the teacher moves the date, they stop matching and both show.
- **Midnight:** exactly 00:00 in Asia/Karachi becomes 23:59 of the previous day when mapped, and the original is kept. Today only the Overview applies this rule; the Deadlines list would show "Mon · 00:00".
- **Missing from the feed:** remove a future item only after two good syncs without it. Keep past ones. After three days unmarked, a past item leaves the list instead of staying "overdue", because the feed has no submission status.
- **Course match:** normalised course code, then "Lab". If it is not unique, ask once and remember.
- **AI:** the server planner reads only the synced planner, so it will not know LMS items. Accepted.
- **When:** on app open if the last success is over 30 minutes old, and on "Sync now". Failures stay quiet (030). Only an invalid link is shown, in LMS settings.

"Open in LMS" can probably link only to the calendar day. The feed is not expected to carry an activity link, an "opened" date, a week number or a status, so the task-detail mockup cannot be filled from it. Confirm with a real export.

## 6. Problems in the requirements

| Where | Problem | Ruling |
|---|---|---|
| REQ-LMS-002/003 | Secret stored in Supabase, server fetch | Phone only (section 5) |
| REQ-LMS-025 | `mod_quiz_finish` does not exist | `mod_quiz_process_attempt` |
| REQ-LMS-020 | The university password is typed into Kaivo | Browser sign-in |
| REQ-LMS-042 | "Generate from slides (AI)" | The demo adds ready-made sample questions and says so |
| REQ-LMS-007 | Feeds Overview, reminders and achievements | Not in the demo. Later: Overview, Deadlines and reminders, but not achievements |
| Previews | `teacher-preview.png`, `lms-preview.png`, and 032's `design.md` and teacher preview show names that may belong to real teachers (breaks REQ-Q-005) | Not used in code. Replace them before showing anyone |
| AC-01 to AC-06 | Describe the real LMS | Not claimed by this round. [tasks.md](tasks.md) has its own acceptance |
