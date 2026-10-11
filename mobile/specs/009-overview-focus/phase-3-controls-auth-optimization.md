# Phase 3 — Removal controls, Google-only access, and optimization

Created: 2026-10-11. Status: detailed proposed specification; no implementation or deployment implied. Requirement prefix: OF3.

## 1. Outcome, scope, and precedence

Students can remove unwanted subjects from their timetable, choose whether to archive or permanently delete a course, and delete a room they own. Google is the sole sign-in method. Core screens remain responsive as academic and collaboration data grows.

This is the third phase of the [Overview and Focus plan](README.md). It depends on the existing academic, planner, identity, and room foundations. Focus-specific cleanup depends on Phase 2; authentication and removal work can start independently of the timer UI.

**OF3-001 — Explicit overrides:** The current user request supersedes earlier guest/Google parity requirements in mobile foundation and common quality specs, and extends the earlier archive-only course policy. Equal room collaboration permissions remain for ordinary work, but only the room owner can delete the room or transfer ownership. Task assignee/credited owner is not the room owner.

**OF3-002 — “Remove guest mode in all”:** Apply Google-only access to all released mobile screens, deep links, services, shared backend operations, and any web client using the same product accounts. Remove guest/device-preview entry points and production fallback paths. If a shared web client still supports guest access, it must be updated as part of this phase before the shared backend cutover. This includes backend authorization; hiding a button is insufficient. Development fixtures remain isolated, never a production login bypass.

The new supporting menus and dialogs are proposed designs, not additional supplied image evidence. Reuse the existing ivory/navy/mint theme, accessible action sheets, persistent labels, and explicit destructive-action styling.

## 2. Current repository findings

- Foundation account types currently include `device`, `anonymous`, and `google`. The provider includes anonymous authentication, local device workspaces, and Google linking. Account UI contains guest/device-specific messaging.
- Course specifications already define archive behavior; backend academic mutations include archive operations. Permanent course deletion needs an explicit dependency policy and new authorized mutation behavior.
- Planner models represent recurring series and cancelled occurrences. A visible removal flow must distinguish a single occurrence from future scheduling and course deletion.
- The inspected mobile room model has no explicit room-owner property. A task's `owner` field is an assignee, not evidence of room ownership. Ownership migration must be verified against authoritative creation evidence before deletion is enabled.
- Shared backend data spans academic/planner/grading documents and room tables. A partial client-side cascade would leave inconsistent data; deletion must be coordinated by the backend.

These findings are from inspected source/specifications, not a hosted database audit.

## 3. Timetable: remove a class or subject

**OF3-T01 — Entry points:** Add “Remove from timetable” to class detail/editor overflow and a course-level timetable action. Do not make swipe the only way to remove an item. Display the course name, date/time, and affected scope before confirmation.

| Choice | Behavior | Records preserved |
|---|---|---|
| This class only | Cancel the selected occurrence, including a one-off class; create an exception for a recurring series | Course, other occurrences, existing recorded attendance |
| This and future classes in this series | End recurrence immediately before the selected occurrence; exclude it and later exceptions/overrides from active planning | Earlier occurrences and their attendance, other series for the course |
| Remove this subject from timetable | Remove all not-yet-started occurrences across every series for the selected course in the selected academic period, from the displayed effective instant onward | Course in My courses, earlier/ongoing classes, deadlines, marks, study history |

**OF3-T02 — Boundaries:** Default to “This class only”; never default to the widest scope. The subject-level action is scoped by stable course ID and period, not matching text. Display the effective date/time and study timezone. For a past occurrence, allow only the single-occurrence choice; future-series changes start from an explicitly selected future occurrence.

**OF3-T03 — Recorded attendance:** A recorded past/ongoing occurrence cannot silently lose attendance. Removing it first shows its mark and asks whether to preserve it in history or explicitly void it because the class did not occur. Default is preserve. Voiding is an auditable correction and recomputes attendance using existing academic rules; cancellation must never count as an absence. Subject-wide future removal excludes any unexpectedly pre-recorded occurrence until individually reviewed.

**OF3-T04 — Dependent updates:** On canonical success, remove affected future blocks from Day/Week views, next-class cards, course schedules, and class counts; cancel their pending reminders. Do not delete independent deadlines. If all future classes are removed, show “No scheduled classes” and “Add class.”

**OF3-T05 — Reliable confirmation:** Preview affected recurring series, date range, exceptions, and reminders from the server. Validate the revision again on commit; if the preview changed, refresh and reconfirm. Show progress, prevent double submissions, and return to the timetable after success. Failed operations preserve the original timetable and offer retry.

**OF3-T06 — Future scheduling:** Removing a subject is not a permanent ban. The user may add a new class later. Cancelled/truncated series must not spontaneously return on recurrence regeneration, device restart, sync, or course restoration. No whole-history purge is offered through the timetable action.

## 4. My courses: archive or delete

**OF3-C01 — Choices:** Course card overflow and course detail offer “Archive course” and “Delete course.” Archived courses offer “Restore course” and “Delete course.” Add Active/Archived filtering with counts and distinct empty states. Course names need not be unique; dialogs include code and period to disambiguate.

**OF3-C02 — Archive:** Reversible. Keep course identity, schedule definitions, deadlines, attendance, grading configuration/results, and study history. Exclude it from active course selectors, future timetable, next class, active attendance warnings, and active deadline summaries/reminders. Historical academic reporting remains available and archived earned grades continue to count under existing GPA rules. Label archived history instead of silently omitting grades.

**OF3-C03 — Restore:** Reactivate retained records from the current time forward. Before restore, preview future schedules/deadlines and overlaps introduced since archive. Require resolving schedule conflicts under the existing planner policy; do not drop conflicts silently. Past-due incomplete deadlines reappear as overdue. Do not replay missed notifications. Explicitly removed timetable entries remain removed.

**OF3-C04 — Delete:** Permanent product action with no Undo claim. Show an impact preview and a confirmation requiring the user to type `DELETE`. Offer Archive as a separate safer choice without obstructing deletion. Commit is available only online with verified ownership and current revision. Copy: “Delete [course] and its linked academic records? This cannot be undone.” List actual counts and consequences below it.

| Linked data | Archive | Permanent course deletion |
|---|---|---|
| Course metadata | Retain, marked archived | Remove |
| Class series, overrides, cancellations | Retain, hide from active planning | Remove for this course only |
| Course deadlines, including completed | Retain as archived history | Remove; preserve unrelated personal deadlines |
| Attendance records and course requirement | Retain | Remove; recompute affected summaries |
| Course marks, assessments, grade configuration | Retain and report historically | Remove; recompute GPA and coverage labels |
| Shared institutional grading rules, period, semester goal | Retain | Retain; show missing/changed coverage when applicable |
| Completed Focus sessions and study credit | Retain | Detach course ID and clear course-name snapshot to “Deleted course”; retain earned study minutes/streak |
| Shared rooms, messages, tasks, files | Retain | Retain; detach optional personal course linkage without deleting shared content |
| Course reminders and cached summaries | Suspend active reminders | Cancel and invalidate |

**OF3-C05 — Active Focus:** If the course has a running/paused Focus session, deletion preview must disclose that the timer will continue as General study. Commit clears its course reference; duration, state, and already-earned study credit remain unchanged. Archive allows that session to finish but prevents selecting the archived course for new sessions.

**OF3-C06 — Integrity:** Delete is atomic across owned academic/planner/grading records and relationship detachment. A stale client cannot recreate the course or its dependents. Other courses with the same name remain untouched. Success routes out of deleted detail pages, updates every affected module, and states that removal may change GPA. No default zero grade is inserted for missing data.

## 5. Rooms: owner-controlled deletion

**OF3-R01 — Ownership:** Each active room has exactly one stable `ownerUserId`, separate from creator history and task assignees. New rooms assign ownership to the authenticated creator in the creation transaction. Display “Owner” beside that member. Members retain existing shared editing powers, without room deletion/ownership-transfer powers.

**OF3-R02 — Owner deletion flow:** Room settings/overflow exposes “Delete room” only to its owner. Show the room name and counts of members, tasks, messages, Library entries/files, and reminders, with copy: “This removes the room for everyone.” Require `DELETE` confirmation. Nonowners see “Leave room,” never room deletion. The server rejects nonowner deletion regardless of UI visibility.

**OF3-R03 — Atomic access removal:** On confirmation, lock/revalidate room ownership and revision, mark the room deleted, and revoke membership-based access, invitations, join codes, writes, realtime delivery, file retrieval, and reminder eligibility in one canonical operation. This logical deletion is the success boundary. Physical cleanup may finish asynchronously; a deleted room is never accessible while cleanup is pending.

**OF3-R04 — Cleanup:** Remove tasks, chat, Library entries, room-scoped files, reminders, and ordinary activity data. Delete only files owned exclusively by this room; preserve separately owned/shared resources. Purge live storage within 24 hours using retryable cleanup jobs. Minimal deletion receipts may remain without room content to prevent duplicate operations/resurrection. Existing restricted moderation evidence follows its documented retention policy and is not visible as a room. Backups follow the documented service retention schedule; do not promise instant erasure of backups or previously downloaded copies.

**OF3-R05 — Other members:** Online clients leave the deleted room view, clear room caches, and show “This room was deleted by its owner.” Offline clients clear it at next authoritative reconciliation; cached room data is unavailable after sign-out. Deep links/join links show “Room unavailable.” Previously delivered notifications may remain in the OS tray but cannot reopen content. Pending writes fail with a terminal deleted-target result.

**OF3-R06 — Transfer/leave:** An owner leaving a nonempty room must transfer ownership to a current Google-authenticated member or delete the room. Transfer requires recipient acceptance, has a 7-day expiry, and grants no owner rights until acceptance. Acceptance revalidates both memberships/current owner and is atomic. Until then, the existing owner remains responsible. A sole member who owns the room must delete it before leaving. Account-deletion flows must resolve owned rooms under the same policy before removing the owner.

**OF3-R07 — Legacy rooms:** Backfill only from verified creator records or attributable creation audit evidence. Do not infer owner from first member, oldest current member, task assignee, or UI ordering. Ambiguous rooms remain usable to existing members but room deletion/transfer is disabled with explanatory copy until an audited administrative ownership resolution. Report the number of unresolved rooms before release; do not claim universal deletion support while any remain unresolved.

## 6. Google-only authentication and guest retirement

**OF3-A01 — Entry:** The signed-out screen has one authentication action: “Continue with Google.” Remove “Continue as guest,” “Try on this device,” anonymous signup, guest onboarding, guest settings copy, and automatic local/anonymous fallback. A cancelled Google flow returns to this screen without creating another kind of account.

**OF3-A02 — Gate all surfaces:** Boot, restored sessions, deep links, push links, protected routes, downloads, realtime subscriptions, and backend reads/writes require a verified Google-linked product identity. Anonymous authentication may still produce an authenticated database role in the current system; checking that role alone is insufficient. Do not trust client `kind` fields or editable profile metadata as proof of Google identity. Define verification in trusted backend authorization.

**OF3-A03 — Session behavior:** Distinguish loading, authenticated, signed out, expired, and recoverable network failure. Existing valid Google sessions may read their own labelled cached data offline; offline access is not a guest mode. Expired/unverifiable sessions cannot create a new identity or perform server mutations. Preserve safe drafts per account and ask for Google reauthentication. Sign-out clears protected in-memory views, subscriptions, local notifications, and account caches, and invalidates outstanding async results.

**OF3-A04 — Errors:** Cover consent cancellation, callback failure, unavailable network, revoked credentials, and backend configuration failure with retryable, plain-language messages. No raw token/secret output. Preserve a validated intended deep-link destination through sign-in and recheck access afterward. Do not classify every nonanonymous account as Google without verification.

**OF3-A05 — Existing guest users:** Retire guest access through a restricted migration screen, not silent data deletion. It may inspect the user's own legacy migration inventory and link/claim it, but cannot open ordinary application features. Offer “Continue with Google to keep your data.” Where the existing anonymous identity can be linked without changing its ID, preserve that ID and all relationships.

**OF3-A06 — Identity collision/device data:** If Google already belongs to another account, do not overwrite either workspace or merge by email/name. After proof of control of the legacy session and destination Google account, show an import preview. Import device/guest personal records with new stable IDs and remapped references; distinct same-name courses stay distinct. Merge room membership without duplicates and transfer legacy ownership only with server-verified provenance. Deduplicate repeated migration attempts using a migration receipt. Unsupported/conflicting records remain in the migration inventory with an actionable explanation.

**OF3-A07 — Migration safety:** Preserve source data until destination counts, links, and integrity checks pass and the user sees completion. Migration rollback leaves the original source recoverable. A lost anonymous session is not recoverable through an email guess. Provide an honest recovery message. Do not invent a recovery guarantee. Retain restricted migration access for existing users until a separately communicated retirement policy is approved; this does not allow new guest creation or continued guest feature use.

**OF3-A08 — Cutover:** Inventory mobile/web entry points, auth configuration, account types, APIs, policies, storage, jobs, tests, and documentation. Deploy migration capability and Google checks before disabling anonymous creation. Older clients receive an update/sign-in-required result and cannot bypass policy. Remove active guest code paths after compatibility migration is established; retain only isolated migration readers. Fresh installs with missing backend configuration show a setup error, never device preview.

## 7. Mutation, authorization, and failure contract

**OF3-D01:** Destructive operations use stable target IDs, an idempotency key, expected revisions, and a server-generated impact preview token. Derive actor/ownership from trusted authentication. Validate target state again within the transaction. Repeated success returns the original safe result; unauthorized requests disclose no private target details.

**OF3-D02:** Timetable removal, course archive/restore/delete, room delete, ownership transfer, and migration commit require connectivity. Do not queue irreversible actions silently while offline. Keep dialogs/drafts available with “Connect to continue.” Phase 2's local timer behavior remains supported.

**OF3-D03:** Use a consistent backend lock order for affected academic/planner/grading/room records. A mutation either commits its canonical changes or leaves the previous canonical state intact. Asynchronous file/notification cleanup uses durable jobs, retries, and observable terminal failures. Unknown network outcomes are resolved by idempotency status, not another destructive request with a fresh ID.

**OF3-D04:** Invalidate only affected caches; synchronize other active clients and reject writes to tombstoned IDs. Scope receipts, requests, and local state to account identity. A response arriving after sign-out, account switch, deletion, or membership loss cannot restore inaccessible data.

## 8. Optimization requirements and measurement

Optimization means measured improvement without weakening authorization or changing calculations. Record a baseline before implementation, then compare the same release build, device, dataset, network, and run conditions. These are proposed release targets, not measured current performance.

| ID | Work | Acceptance target |
|---|---|---|
| OF3-P01 | Load critical Overview data before optional room/history content; reuse in-flight reads and account-scoped cache | Cached Overview useful content within 500 ms p95 of navigation; cold online Overview within 2.5 s p95 on the benchmark network |
| OF3-P02 | Paginate room messages, activity, and files; virtualize long course/deadline lists | At most 50 records per history page; no entire-history fetch on room open; scrolling has under 5% dropped frames in the benchmark trace |
| OF3-P03 | Memoize derived summaries by relevant data revision; bound recurrence expansion to visible dates plus a documented buffer | A timer tick does not rerender unrelated course/room lists; week navigation does not expand all historical recurrences |
| OF3-P04 | Index measured owner/member/date queries, avoid per-row dependent requests, and compute cascade previews on the server | No query count proportional to visible row count; initial route has at most 6 application data requests, excluding auth/static assets and explicitly paginated history |
| OF3-P05 | Reconcile timer using timestamps; suspend visual tick work off-screen/background | Zero scheduled JavaScript timer repaint ticks while backgrounded; resume keeps Phase 2 timing accuracy |
| OF3-P06 | Reuse subscriptions and dispose listeners, image/file previews, and stale requests | After 30 open/close cycles, listener/subscription counts return to baseline; settled memory is within 10% of warmed baseline |
| OF3-P07 | Provide immediate pressed/pending states; avoid blocking the UI on cleanup | Visible action feedback within 100 ms; ordinary canonical mutation acknowledgement within 1.5 s p95 on benchmark network; file purge progresses separately |
| OF3-P08 | Bound and isolate local cache; remove deleted/account-switched data | Document cache limits and eviction; no deleted entity reappears after restart/offline reconciliation; no protected data appears under another account |

Benchmark fixture: 100 courses across 8 periods, 300 recurring series, 2,000 deadlines, 5,000 attendance records, 20 rooms, and one room with 10,000 messages. Use at least one physical midrange Android device and the oldest supported physical iPhone; record model, OS, app version, and build type. Use a controlled 10 Mbps network with 100 ms round-trip latency and collect at least 30 runs per timed journey. Exclude Google-provider consent time from app latency measurements but report it separately. Device selection must follow the actual supported platform floor at implementation time.

Instrument durations, request counts, cleanup lag, migration failures, and authorization rejections without logging message text, tokens, or sensitive document contents. Never claim optimization success from development-server impressions alone.

## 9. Acceptance scenarios

| ID | Scenario and expected outcome |
|---|---|
| OF3-AC01 | Remove one recurring occurrence: only that instance disappears; course and other weeks remain; retry produces no duplicate exception. |
| OF3-AC02 | Remove this/future series across a timezone or DST boundary: earlier classes and attendance survive; later overrides cannot resurrect the series. |
| OF3-AC03 | Remove a subject with two series: future classes from both disappear only in the selected course/period; deadlines and My courses remain. |
| OF3-AC04 | Remove a marked occurrence: preserve-history default keeps the mark; explicit void corrects the attendance denominator without creating an absence. |
| OF3-AC05 | Archive/restore a course: history and GPA remain, active scheduling pauses, restore previews conflicts, and explicitly removed classes stay removed. |
| OF3-AC06 | Delete one of two same-name courses with linked data: exactly the previewed records disappear; independent grades/rules/rooms survive; GPA coverage recalculates. |
| OF3-AC07 | Delete a course during Focus: timer continues as General study; completed credit/streak survives; neither course name nor live foreign key remains attached. |
| OF3-AC08 | Nonowner calls room deletion directly: denied by backend; owner deletion succeeds and invalidates invites, links, reads, writes, and file access. |
| OF3-AC09 | Room deletion races with a member message/upload: no post-delete content becomes accessible; orphan upload cleanup completes; retry returns the same outcome. |
| OF3-AC10 | Transfer ownership: only accepted current-member transfer changes owner; old owner loses delete permission; expiry/membership change prevents stale acceptance. |
| OF3-AC11 | Legacy owner is unknown: no arbitrary member receives ownership; administrative resolution is auditable before delete becomes available. |
| OF3-AC12 | Fresh install/cancelled Google sign-in/missing config: no guest or device workspace is created; protected routes and APIs stay inaccessible. |
| OF3-AC13 | Anonymous or non-Google token from an old client: ordinary data access is denied; eligible legacy migration remains restricted and available. |
| OF3-AC14 | Guest-to-Google linking and collision import: records, relationships, and owner rights are preserved only with verified control; retries neither duplicate nor overwrite. |
| OF3-AC15 | Offline destructive action/network timeout/stale preview: no silent deletion queue; unknown result is reconciled idempotently; stale preview requires reconfirmation. |
| OF3-AC16 | Sign-out/account switch during read/mutation: stale results cannot repopulate protected screens; subsequent Google account sees only its own data. |
| OF3-AC17 | Failure during coordinated course delete rolls back canonical changes; failed room file cleanup keeps access revoked and retries to the purge deadline. |
| OF3-AC18 | Screen reader/large text/small width: menu choices, consequences, confirmation input, errors, and progress remain accessible without color-only meaning. |
| OF3-AC19 | Performance fixture meets the declared p95/frame/request/memory budgets on both benchmark devices; report baseline and final evidence. |
| OF3-AC20 | Shared web client, storage access, realtime, scheduled jobs, and deep links enforce the same Google/ownership/deleted-target rules as mobile. |

## 10. Delivery order and release checklist

1. Inventory existing guest data, room ownership evidence, dependency relations, client compatibility, and baseline performance. Specify trusted Google verification and migration authorization before implementation.
2. Implement backend ownership/migration primitives, preview/commit operations, revisions, deletion receipts, and cleanup jobs. Include fresh-project setup and upgrade migrations; test against populated data, not only empty schemas.
3. Add Google-only UX and restricted migration, then timetable/course controls and owner room settings. Integrate cache invalidation, notifications, Focus, and web compatibility.
4. Run migration rehearsals and failure/concurrency/security tests; perform targeted optimization from measured bottlenecks, then native visual/accessibility/performance verification.
5. Cut over after Google sign-in and migration work on supported clients; disable anonymous creation and deny old-client guest access. Monitor failures and cleanup jobs. Rollback must not re-enable guest bypass or resurrect deleted content.

- [ ] All OF3 acceptance cases have recorded evidence, including direct API authorization tests.
- [ ] Guest inventory and room ownership backfill are reconciled; unresolved cases are documented and resolved before claiming full availability.
- [ ] Course/room impact previews agree with actual cleanup counts; required backup/retention messaging matches operated storage policy.
- [ ] Google sign-in works on native iOS/Android and the shared web client, including cancellation, session restoration, and identity collisions.
- [ ] No released guest/device entry path, fallback, protected-route bypass, or unrestricted legacy migration endpoint remains.
- [ ] Required lint/typecheck and relevant domain/integration tests pass; native lifecycle/accessibility and performance evidence are attached.

Not part of this specification-writing task: executing deletions, migrating user data, disabling a hosted authentication provider, deploying changes, or publishing builds. Those actions belong to implementation/release work. No new payments, AI features, public rooms, or general administrator dashboard are introduced.
