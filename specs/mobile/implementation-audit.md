# Mobile implementation audit

Reviewed 2026-10-09 (America/Los_Angeles), in the existing working tree. No deployment,
account migration, real student writes, or release approval was performed. Environment
credentials were not changed. Existing unrelated workspace changes were preserved.

## Findings completed

- Repaired malformed, duplicated SQL in the attendance migration. Added a PostgreSQL
  integration suite that applies **all nine migrations in order**, then exercises the
  academic, planner, attendance and grading RPCs, retries and ownership boundaries.
- Connected course cards and details to saved current/future schedules and distinct rooms.
  Added actual assessment weights and totals to course details. Historical grading links
  now open the selected course's saved rules; new-version previews use the current sequence.
- Restored Overview's next-class/deadline-first hierarchy. Archived courses no longer
  contribute to active planning or reminders; explicit archived views retain saved history.
- Removed the obsolete GPA “Soon” label, retained the academic subtab during workspace
  navigation, and retained the archive filter when returning from course details.
- Exposed selected/disabled control state to the installed web accessibility implementation
  while retaining native accessibility state.
- Separated foreground device alerts from the in-app preference, with independent activation
  times. Validated persisted preferences, migrated older settings, serialized delivery claims,
  and rechecked eligible events before OS dispatch. Claims persist before dispatch: an OS
  failure can mean a missed attempt, never a guaranteed delivery or automatic duplicate retry.
- Included notification preferences in serialized device-workspace deletion and corrected
  the deletion disclosure to include planner, attendance and grading data.
- Added independent grading tests for all eight MP05 numerical acceptance cases, integration
  browser journeys, notification validation tests and recurrence-summary tests. Updated stale
  browser locators to target actual controls and visible screens in the retained navigation stack.
- Replaced obsolete starter documentation with setup instructions and this evidence record.

## Phase review

“Implemented” here describes source behavior. It does not certify every visual, native,
hosted, usability or performance release requirement.

| Phase | Implemented scope and audit result | Evidence | Still required for release |
|---|---|---|---|
| MP01 Foundation | Profile, device workspace, guest/Google integration, appearance, seven workspace destinations, identity guards and dirty-form protection. Corrected web selection semantics. | `foundation.test.ts`; foundation browser journeys; SQL ownership checks | Real guest-to-Google linking/cancellation/conflict and native callback tests; cloud deletion/retention policy |
| MP02 Courses | Period/course validation, partial credit coverage, distinct identities, archive/restore. Finished schedule/room summaries and archive filter retention. | `courses.test.ts`, `course-schedule.test.ts`; course/integration browser journeys; academic SQL suite | Canonical visual fixture review, native large-text and screen-reader review |
| MP03 Planner | Weekly recurrence, occurrence edits, overlap handling, DST resolution, deadline completion, exact-time Overview summaries. Restored Overview hierarchy and archive integration. | `planner.test.ts`; integration browser journey; planner SQL used by attendance suite | Native notification timing and complete native timetable/editor interaction review |
| MP04 Attendance | Explicit occurrence records, correction/clear, exact risk/recovery math, future-course defaults. Repaired previously undeployable SQL migration. | `attendance.test.ts`; three browser journeys; actual attendance RPC tests | Real hosted RLS/session behavior and native accessibility review |
| MP05 Grading | Versioned bands, exact rational arithmetic, marks/targets, sufficient minima, compatible weighted GPA and coverage. Finished course weight display and context links. | `grading.test.ts` covers AC-001–008; grading SQL suite; marks-save/reopen browser journey | Institutional rule verification by each user; native editor/visual review; unsupported policies remain explicitly unsupported |
| MP06 Rooms | Invite-only membership, ten-member cap, equal task editing, completion attribution, counts and progress, retries/conflicts. | `rooms.test.ts`; actual room SQL suite; earlier browser record in `006-room-board/verification.md` | Current room browser rerun; real multi-connection capacity race; hosted/native review; gated lifecycle/recovery policy |
| MP07 Collaboration | Plain chat, references, paginated history, pins, Library, structured events, activity, private file validation and report intake gates. | `collaboration.test.ts`; backend room/file tests including content validation, references, revocation and report receipts | Deploy/test file Edge Function; actual operator intake/contact; native long-history/keyboard/upload/revocation journeys and load profile |
| MP08 Integration | Canonical summaries, notification center, read state, independent preferences and foreground delivery attempt. Finished cleanup, archive suppression and integration regressions. | `notifications.test.ts`; integration browser journeys; prior-phase suites | Background/closed-app delivery, physical-device permission/delivery behavior, full fourteen-screen visual/accessibility review and native performance |

## Screen/reference evidence map

The original reference files remain authoritative. This table records source coverage,
not a claim that normalized screenshot overlays have passed.

| Screen | Reference in `images/` | Route | Automated evidence |
|---|---|---|---|
| M01 Overview | `download (2).png` left | `overview.tsx` | Planner arithmetic; integration hierarchy/canonical data; attendance browser |
| M02 Workspace | `download (2).png` right | `workspace.tsx` | Foundation and academic-subtab browser navigation |
| M03 Timetable | `download.png` left | `timetable.tsx` | Occurrence/DST/overlap model tests; native layout open |
| M04 Class editor | `download.png` right | `class-editor.tsx` | Validation/retry/history model and SQL tests; native interaction open |
| M05 Deadlines | `download (3).png` left | `deadlines.tsx` | Due-now/sort/completion model; archived-record browser view |
| M06 Deadline editor | `download (3).png` right | `deadline-editor.tsx` | Deadline validation/retry model; full native keyboard journey open |
| M07 Courses | `download (4).png` left | `courses.tsx` | Creation, credits, archive, conflict, reopen browser tests |
| M08 Course detail | `download (4).png` right | `course/[id].tsx` | Schedule/room/assessment-weight integration browser tests |
| M09 Attendance | `download (5).png` left | `attendance.tsx` | Reference arithmetic, corrections, requirements browser tests |
| M10 GPA | `download (5).png` right | `gpa.tsx` | Eight numerical ACs; marks edit/reopen and responsive browser tests |
| M11 Room Board | `download (1).png` left | `room.tsx` | Room model/SQL and earlier browser evidence |
| M12 Room Chat | `download (1).png` right | `room-chat.tsx` | Collaboration SQL/model and earlier browser source; current native reading-position review open |
| M13 Settings | `download (6).png` left | `settings.tsx` | Theme, profile and notification preference browser tests |
| M14 University grading | `download (6).png` right | `grading-rules.tsx` | Band validation/versioning model/SQL; native layout review open |

## Delivery and data policy

- Foreground only: personal deadline offsets 15/60/180/1440/2880/10080 minutes and due
  structured room events. Personal eligibility excludes completion, archived courses,
  obsolete revisions and offsets before channel activation. Room alerts are retrieved
  through current membership checks. Background and terminated-app delivery are unsupported.
- In-app read state and device permission are distinct. A browser permission denial is not
  repeatedly prompted. Native permission APIs are implemented but physical-device results
  are not inferred from browser tests or successful bundling.
- Delivery copy contains no private room/task text. The current client polls while active;
  no claim of instantaneous server-push revocation is made. A foreground alert is an attempt,
  not proof it appeared. OS-side/background delivery would need a separately verified design.
- Device records are local and do not migrate to a cloud account implicitly. Google linking
  uses the existing guest identity. Hosted guest/linking conflict behavior needs real testing.
- Cloud deletion, shared retention/recovery and room lifecycle remain policy-gated. The
  audit does not invent retention periods or enable destructive shared actions.
- Reports require a configured real operator; file transfers require the deployed Edge
  Function. Passing isolated SQL/content tests is not evidence of deployed services.

## Verification environment and limits

Windows host; Node's built-in test runner; Expo 57 / React Native 0.86; installed Chrome
through Playwright; viewport checks at 320×568, 390×568/844 and 430×568. The integration
fixture freezes 2026-10-06 09:35 UTC; attendance uses its separately documented UTC fixture.
These are functional fixtures, not the canonical Asia/Karachi visual-comparison fixture.
Backend tests run the real migration SQL against PGlite with fixture auth roles/claims.

The dedicated room-browser test server was rejected by automatic approval review with
“blocked by policy” and no more specific reason. Its current browser rerun is not claimed.
The independent SQL/model suites ran successfully. No hosted project changes were attempted.

Android export verifies module resolution and bundle generation only: it is not an APK,
signed build, installation, permission test, screen-reader test or performance measurement.
VoiceOver/TalkBack, 200% native text, keyboard/safe-area behavior, fourteen reference overlays,
95/100 latency targets and representative-user success rates remain unmeasured.

Framework references checked before changes: [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/),
[notifications](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/), and
[React Native accessibility](https://reactnative.dev/docs/accessibility).

## Reproduction

From `mobile`: `npm run typecheck`, `npm run lint`, `npm test`.
From the workspace: `npm --prefix backend/tests test`.
See [mobile README](../../mobile/README.md) for the isolated preview browser command.
Android bundle check: `npm exec expo export -- --platform android --output-dir dist-audit-android`
with `EXPO_NO_DOTENV=1`. Generated artifacts remain ignored.

Final command outcomes and individual acceptance coverage are recorded below after verification.

## Acceptance coverage (scope-qualified)

Each row identifies available evidence and any missing part. Model/SQL results do not imply native screen acceptance.

| Acceptance | Evidence scope | Result / remaining verification |
|---|---|---|
| MP01-AC-001 | Browser/model | Empty device entry; hosted anonymous first-use open. |
| MP01-AC-002 | Open | Real Google-link cancellation and retained guest draft test required. |
| MP01-AC-003 | Open | Real existing-Google-identity conflict test required. |
| MP01-AC-004 | Browser | Theme save/reload and Light/Dark screenshots; native legibility open. |
| MP01-AC-005 | Browser | Profile keep-editing/discard journey. |
| MP01-AC-006 | Partial | Identity epoch and device deletion tests; hosted account-switch race open. |
| MP02-AC-001 | Browser/model | Name-only course and unknown-credit handling. |
| MP02-AC-002 | Partial | Three-course/nine-credit browser fixture; full canonical visual metadata review open. |
| MP02-AC-003 | Browser/model | Partial credit subtotal and missing-credit coverage. |
| MP02-AC-004 | Browser/model | Retake identity, owned course detail and schedule/grading integration. |
| MP02-AC-005 | Model/source | Distinct recurrence rooms covered; two-room native rendering review open. |
| MP02-AC-006 | Browser/model | Archive/restore, active planner suppression, history retained. |
| MP03-AC-001 | Model/browser | Frozen next-class arithmetic and integration next-class label. |
| MP03-AC-002 | Model | Both overlap identities retained; native geometry review open. |
| MP03-AC-003 | Model | Future recurrence preserves old versions and attendance identity. |
| MP03-AC-004 | Model | Due-now equality and subsequent overdue transition. |
| MP03-AC-005 | Model | Idempotent lost-response retry and completion revision. |
| MP03-AC-006 | Model | Three current-week deadlines with overdue retained. |
| MP03-AC-007 | Partial | Module-local implementation and empty model; hosted slow-room browser failure open. |
| MP04-AC-001 | Model/browser | 18/20 fixture permits four immediate misses. |
| MP04-AC-002 | Model/browser | 14/18 fixture permits no next miss. |
| MP04-AC-003 | Model/browser | 12/18 fixture needs six consecutive attendances. |
| MP04-AC-004 | SQL/model/browser | Correction, clear, canonical counts and stable occurrence identity. |
| MP04-AC-005 | SQL/model/browser | Future-course default does not mutate existing requirements. |
| MP04-AC-006 | SQL/model/browser | Failed/stale/retried attendance writes preserve canonical state. |
| MP05-AC-001 | Model/browser | 36 earned, 60 remaining, 4 lost; 73.34% and 74 whole marks. |
| MP05-AC-002 | Model | Breakdown exactly 36/44/16/4; UI uses these values. |
| MP05-AC-003 | Model | 79.95, 80, 84.5, 85 and 100 map to expected bands. |
| MP05-AC-004 | SQL/model | Gap, overlap, duplicate-label validation and rejected saves. |
| MP05-AC-005 | Model | 97% target unreachable by one point. |
| MP05-AC-006 | Model | 31.34 quality points / nine credits; coverage-labelled 3.48. |
| MP05-AC-007 | Model | Raw 3.496 remains below 3.50 despite display rounding. |
| MP05-AC-008 | Model | Blank remains pending; scored zero contributes loss. |
| MP06-AC-001 | SQL | Atomic room plus named creator; idempotent creation. |
| MP06-AC-002 | Partial | Capacity and existing joins pass SQL; independent simultaneous connections open. |
| MP06-AC-003 | SQL | Outsider/private-table denial and minimal invite preview. |
| MP06-AC-004 | Model/SQL | Six-task 3/6 progress independent of filters. |
| MP06-AC-005 | SQL | Nonowner completion credits owner separately from actor. |
| MP06-AC-006 | SQL/model | Reopening clears current completion credit and decreases progress. |
| MP06-AC-007 | SQL | Stale, wrong-room and deleted targets rejected. |
| MP06-AC-008 | Earlier browser | Clipboard denial/fallback evidence retained; current rerun blocked. |
| MP07-AC-001 | SQL/model | Stable send identity and duplicate retry suppression; current browser rerun blocked. |
| MP07-AC-002 | Open | Native history scroll position and new-message affordance need interactive review. |
| MP07-AC-003 | SQL | One active pin per source and no duplicate resource pin. |
| MP07-AC-004 | SQL/content | Inclusive cap, malformed/spoofed bytes and transactional Ready checks; hosted upload open. |
| MP07-AC-005 | SQL | Same-room references enforced without outsider titles. |
| MP07-AC-006 | SQL/model | Revisions cancel obsolete event eligibility; native OS delivery open. |
| MP07-AC-007 | SQL | Ordinary chat creates no structured event. |
| MP07-AC-008 | Partial | SQL membership denial and earlier browser revocation; native mid-upload test open. |
| MP07-AC-009 | SQL | Configured intake returns durable receipt; real operator deployment open. |
| MP08-AC-001 | Partial | Personal marks/schedule/archive integration; room SQL counts; native full cross-screen journey open. |
| MP08-AC-002 | Browser | Permission denied, no repeated prompt, independent in-app setting. |
| MP08-AC-003 | SQL/model | Revision/completion/membership eligibility; background delivery unsupported. |
| MP08-AC-004 | Partial | Responsive supporting screens; native 200% text and keyboard chat/deadline test open. |
| MP08-AC-005 | Open | Independent slow room failure needs current integrated browser/native run. |
| MP08-AC-006 | Partial | Epoch/unit checks and deletion browser; real session-switch race open. |
| MP08-AC-007 | Open | All fourteen normalized reference comparisons still required. |
