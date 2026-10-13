# Phase 4 — Tasks, exams, and reminders

Status: specified, not implemented. Requirement prefix: AIP4. Depends on Phase 1 and the shared conversation flow. Every journey supports a typed or spoken instruction.

## Personal tasks and academic deadlines

**AIP4-01:** Support Task, Assignment, Quiz, Exam, Project, and Reminder as explicit personal item kinds. “Buy notebooks” is a Task without a course. “Physics assignment due Friday” is an Assignment associated with the resolved course. Ask only if the distinction changes necessary behavior and cannot be inferred from the instruction; never force a generic task into a fabricated course.

**AIP4-02:** Title is required, trimmed, and limited to 160 characters. Notes are optional and limited to 5,000 characters. Use the user's wording where possible; do not embellish a task with invented requirements. A missing title needs a question. A missing course on a generic task does not.

| Due state | Meaning | List/Overview behavior |
|---|---|---|
| None | No date was requested | Show under “No due date,” after dated pending items; exclude from overdue and due-this-week counts |
| Date | Due on a local calendar date, with no fabricated time | Include in that calendar day/week; overdue only after that date ends in the item's stored study timezone |
| Datetime | Explicit date/time and timezone resolved to an instant | Use existing time-based ordering and overdue semantics |

**AIP4-03:** Capture a study timezone on date-only records for consistent overdue evaluation, while preserving the date as a date rather than a midnight timestamp. Today labels use the viewer's study calendar and must explain differing item timezones when material. For the same date, show timed items ordered by instant, then date-only items, with stable ID tie-breaks; overdue views sort by due date/instant before ID. No-date items never receive an arbitrary epoch time.

**AIP4-04:** “Mark the Physics lab report done” resolves one existing item, clarifying duplicate titles if needed. Save completion, update counts, and cancel its future reminder deliveries. “Reopen it” reverses completion and reconciles future reminders only. Do not replay past reminders. Completion does not change grades or marks.

**AIP4-05:** Updates are field patches. “Change the report to Friday” retains its course, title, notes, and existing explicit time unless the user removes the time or the new date introduces a clock ambiguity. Ask when multiple matching reports exist. Moving an item retains relative reminder offsets and recomputes their instants; absolute reminders retain their explicit instants unless the user requests otherwise.

**AIP4-06:** Existing course archive/deletion behavior applies to linked tasks and deadlines; unlinked personal tasks survive unrelated course deletion. Active lists must not hide course-free tasks through a course-ID filter. Overview, Deadlines, course detail, item editors, notification destinations, and completion controls use one canonical store.

## Exams

**AIP4-07:** “Add a Chemistry exam on November 20 at 9 AM in Hall B” creates one Exam item. A missing course is clarified when a course-specific exam is intended; a clearly personal exam such as a driving test may be course-free. A date is required for an Exam, but a time is optional unless needed for a reminder. Duration/end time and location are optional.

**AIP4-08:** A dated Exam appears in Deadlines and upcoming Overview content. A timed exam also appears as a visually distinct exam entry in the timetable from the same record; do not create a second class series. When no end time is known, show a start marker with “End time not set,” not a guessed hour-long block. A date-only exam appears in the timetable's all-day section.

**AIP4-09:** A supplied end time must follow its start and use a supported same-day interval. Known exam intervals participate in the class/exam conflict policy. Unknown duration is disclosed and does not imply a conflict-free interval. No attendance session, grade weight, marks, or GPA change is generated from scheduling an exam.

## Reminder semantics

**AIP4-10:** Support reminders on timed tasks/deadlines/exams and class occurrences, plus standalone Reminder items. “Remind me tomorrow at 7 PM to revise chapter 3” creates one standalone reminder item. It does not create a duplicate task and duplicate deadline unless the user explicitly requests both.

**AIP4-11:** Relative offsets are whole minutes, distinct, and between 1 and 525,600 (one year), up to eight per item. At-due triggers are represented explicitly, not disguised as an invalid zero offset. “Thirty minutes before” must work throughout storage, alert generation, and OS scheduling; do not retain the existing six-offset filter. A date-only or undated target requires an exact absolute trigger or a question for its due time.

**AIP4-12:** “Remind me every Monday ten minutes before Physics” attaches a reminder rule to the identified weekly series. “Remind me before next Monday's Physics” attaches to only that occurrence. Standalone repeated reminders are outside this first release; ask whether the user wants a single date instead. Do not silently convert an unsupported recurrence into weekly classes.

**AIP4-13:** Relative class reminders anchor to occurrence start. An occurrence override recomputes its relative reminders. A future-series edit updates only the affected future range. Removed/cancelled/archived targets cancel pending future deliveries using the existing domain rules. Past or in-progress class/history protections remain unchanged.

**AIP4-14:** If any requested trigger is already past, do not silently drop it, fire immediately, or shift it into the future. Ask for a new trigger or whether to save without that reminder; the group stays uncommitted meanwhile. The same applies when an ordinary item update would move an existing future relative reminder into the past. Existing past historical deliveries are retained as history, not recreated.

**AIP4-15:** “Add a reminder” appends; “replace my reminders with…” replaces the displayed target's reminder definitions; “remove the one-hour reminder” removes only that match. Ambiguous removal asks which one. None of these commands changes global notification preferences or permission.

## Delivery and truthful status

**AIP4-16:** Distinguish canonical reminder creation from device scheduling and actual delivery:

| Status | User-facing meaning |
|---|---|
| Saved | Definition is committed to the account |
| Permission needed / disabled | Saved, but this device cannot show alerts until the user enables them |
| Scheduled on this device | OS scheduling accepted this trigger on this device |
| Pending retry | Saved; a recoverable scheduler failure awaits reconciliation |
| Unsupported here | Saved and visible in app; this platform cannot provide the promised background alert |
| Past / completed / cancelled | No future dispatch is eligible |

Do not say “you will definitely be notified” or “delivered” merely because scheduling succeeded. OS settings, power management, and platform limits affect delivery. A permission prompt is initiated by an explicit Enable alerts action, not by an arbitrary model tool call. If the user denies permission, preserve the saved item and show the correct state.

**AIP4-17:** On supported iOS/Android builds, schedule future local notifications through the OS so already scheduled alerts can fire when the app is backgrounded. Reconcile on save, edit, completion, cancellation, sign-in, foreground, timezone change, and permission change. Use stable identifiers derived from owner/item/occurrence/reminder/revision; cancel superseded notifications before scheduling their replacements. Retries must not create duplicate alerts.

**AIP4-18:** Use a bounded rolling scheduling window: the next 30 days and at most 50 pending StudyPilot planning notifications per device, ordered by trigger instant and stable ID. Reserve platform capacity for existing focus/other app notifications; effective limits may be lower. Refill on foreground and supported background opportunities. Expose when a later reminder is saved but not yet scheduled locally. Do not promise delivery outside that window if the app is never reopened; server push expansion is a separate capability decision.

**AIP4-19:** In the initial Expo web release, provide in-app reminders and truthful capability labels. Do not claim background/closed-browser delivery unless a separately verified service-worker/push implementation ships. Opening notification settings or granting browser permission alone does not prove closed-browser delivery.

**AIP4-20:** Reminder definitions sync across the account; device permission and scheduled IDs are device-specific. Multiple enabled devices may alert for the same reminder, and the product must state that behavior. Do not claim cross-device exactly-once delivery. Sign-out cancels this account's scheduled local notifications and clears local delivery caches.

**AIP4-21:** Notification content uses the existing privacy-preserving generic lock-screen copy by default. Tapping reauthenticates and opens the canonical target after access checks. Deleted/inaccessible targets show a neutral unavailable message. Editing or undoing a saved reminder cannot retract an alert already shown by the OS; receipts must not promise otherwise.

## Integration completion

**AIP4-22 — Navigation and shortcuts:** Adopt Overview/Timetable/AI/Rooms/More throughout the shared bottom bar. The reference's Exams shortcut at the top of the assistant prepares an exam instruction; it is not an Exams bottom tab. More exposes Deadlines with All/Tasks/Exams/Reminders filters so removing the old Deadlines tab does not remove access to personal planning. Overview links, ordinary item editors, and saved-result links continue to open the correct canonical items and filters. Rooms keeps its existing shared-workspace meaning.

**AIP4-23 — Result cards:** For a task/exam/reminder batch, use the reference's “Added to your planner” card with separate icon-led rows for each saved item and reminder. “View items” opens a group-filtered list based on actual receipt IDs, with per-item links; it must not open only the first item or rerun the AI request. Missing/deleted items receive an unavailable state while other accessible group items remain viewable. Undo applies to the whole operation under Phase 5. A saved reminder needing permission must say so within the card rather than showing an unqualified scheduled status.

**AIP4-24 — Mixed reference journey:** A single typed or voice instruction may add a Calculus exam on October 16 at 10 AM in Hall A, a one-day-before reminder, and a revision task due October 15. Resolve the year/course/timezone normally; commit all items together; show the exam, date-only task, and reminder in one receipt. The task remains date-only, and the exam gets no invented end time. Category selection must not drop actions from another category.

All new variants work in normal editors, list filters, course summaries, Overview counts, timetable exam entries, notification reconciliation, account deletion, and Undo. Tests must explicitly cover a generic task without a course, date-only exam, undated task, arbitrary supported offset, class recurrence reminder, and denied notification permission. See [acceptance](acceptance.md).
