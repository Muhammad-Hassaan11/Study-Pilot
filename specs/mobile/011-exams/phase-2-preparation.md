# Phase 2 — Revision and daily preparation

Status: specified, not implemented. Prefix EX2. Depends on EX1.

## Data and persistence

Add a dedicated owner-scoped preparation store with schema version and revision. Topic: id, examId, title (trimmed 1–160 characters), completed, order, createdAt, updatedAt. Daily task: id, examId, optional topicId, title, scheduledDate (real YYYY-MM-DD), completed, createdAt, updatedAt. Maximum 200 topics per exam and 100 tasks per day; enforce limits on server and client. Never store an independently editable percentage.

Server validates that the linked deadline belongs to the authenticated owner and has type Exam. Use idempotent operation IDs and revision conflicts consistent with existing planner mutations. Use row-level ownership policies and owner-qualified cache keys. Do not store preparation in deadline notes or encode it into course IDs. Changing an exam date retains its topics and dated tasks; notify the student that preparation dates were retained. Deleting or changing the type of an exam must atomically remove or safely orphan-hide dependent records with a documented migration contract. Archiving only hides the preparation; restoring the course restores it.

## Requirements

| ID | Behavior |
|---|---|
| EX2-01 | Add Datesheet / Preparation segments. Selection preserves calendar browsing while the screen remains mounted. Preparation groups topics and tasks by exam with an explicit exam selector. |
| EX2-02 | Users create, rename, reorder, complete, reopen and delete revision topics. Delete requires the existing removal-control pattern; cancellation changes nothing. Empty plan invites adding the first topic. |
| EX2-03 | Progress equals rounded completed topics / total topics × 100. Zero topics displays "No revision plan" with an empty track, not 100%. Eight visual segments approximate this value; readable percentage and screen-reader progress value remain exact to the rounded calculation. |
| EX2-04 | Today's preparation uses the profile calendar date, includes completed and incomplete tasks, and displays at most three on Datesheet with View all. Completing a task does not automatically complete its linked topic or exam. |
| EX2-05 | Checklist controls expose checkbox role and checked state, disable while saving, and retain prior state with inline retry on failure. Double taps cannot duplicate operations. Reopening is supported. |
| EX2-06 | Add/edit tasks choose exam, title, date and optional topic. Topic must belong to the same exam. Past-dated tasks remain in a labelled overdue section until completed or rescheduled. |
| EX2-07 | Failed preparation reads never display 0% or "No tasks" as if loaded. Preparation retry does not hide the exam schedule. Offline cache is clearly labelled and unsaved writes cannot masquerade as synced. |
| EX2-08 | Sign-out/account switch clears in-memory state before another owner's records render. Conflict reload preserves the user's draft for review. |

## Acceptance

Test 0/0, 0/4, 2/4, 4/4 and 1/3 percentages, reopen, delete denominator changes, task/topic independence, duplicate retries, owner mismatch, stale revision, invalid dates, timezone rollover and exam deletion. Verify fresh launch and second device persistence. Reproduce the reference's 50% and two-task checklist with fixture records only. Migrations, provider, UI and ownership tests must ship together before enabling the segment.
