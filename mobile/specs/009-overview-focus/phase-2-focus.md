# Phase 2 — Focus sessions, goals, and streak integration

Status: implemented in this workspace; native lifecycle acceptance remains open. Requirement prefix: OF2. Depends on [Phase 1](phase-1-overview.md). Read the [shared study rules](README.md) first.

## Outcome and navigation

Deliver the full R2 experience: select a course, run a 25-minute session, pause/resume, finish or end early, and see consistent daily credit and streak progress on both screens.

**OF2-01:** Add a Focus route through the existing router. Enter from the Overview streak card and a Focus entry in More. Display “Start focus” when idle and “Resume focus” when a session is active. Focus is a full-screen stack destination without the five-tab bar. Back returns to the prior screen and does not stop an active timer. Reopening restores it.

## Screen requirements

| ID | Requirement |
|---|---|
| OF2-02 | Header contains back, centered “Focus,” and overflow. Overflow opens a small action sheet with “Daily goal” and “How study credit works”; neither is a placeholder. Show “FOCUS SESSION” and “Make room for progress.” below the header. |
| OF2-03 | Course selector shows a book icon, selected course, and chevron. Before starting, select an active course or “General study” when none is appropriate. Lock selection during running/paused sessions with explanatory copy. Archived/deleted courses retain a historical display-name snapshot and do not invalidate an active session. |
| OF2-04 | Center a circular track and mint progress ring around a tabular MM:SS countdown, “remaining of 25 min,” and “SESSION N OF 4.” Use elapsed/1500 for ring fill, clockwise from 12 o'clock. This direction is an adopted rule: the stylized ring in R2 is not a reliable numeric measurement. |
| OF2-05 | Idle displays 25:00 and “Start session.” Running displays “Pause session” with pause icon. Paused freezes the value and displays “Resume session” with explicit paused status. “End session” is secondary and confirms early termination, explaining that incomplete sessions earn no goal/streak credit. Cancelling keeps the previous state. |
| OF2-06 | At zero, show completion with “25 minutes added,” update goal/streak once, and offer “Next session.” A four-session set starts at 1 and advances only on completion; session 4 completion offers “Start a new set.” No automatic next session or break timer. Early endings retry the same ordinal. A set persists across navigation/relaunch until completed or explicitly ended. |
| OF2-07 | Daily-goal card shows timer icon, label, credited/target minutes, proportional bar, and state-aware helper text. Running says “Completing this session adds 25 minutes.” Do not count the active session in the credited numerator. Completion copy reflects committed or pending-sync credit accurately. |
| OF2-08 | Compact streak card reuses Phase 1's calculation, flame, count, and seven dated circles. Footer reads “Stay here. You are doing enough.” The encouraging message is static product copy, not personalized coaching. |
| OF2-09 | Goal editor accepts the shared allowed range/step, validates before save, preserves input on failure, and updates both screens. Loading/error/offline states are readable without obstructing pause/end controls. |

## Timer and lifecycle contract

**OF2-10 — State machine:** `idle -> running -> paused -> running`; `running -> completed` at expiry; `running/paused -> ended` after early-end confirmation. Completed/ended are terminal records. Starting again creates a new session ID. Disable repeated transition taps while committing; invalid or stale transitions do not award credit.

**OF2-11 — Time:** Persist configured duration, accumulated active seconds, last start/resume timestamp, and state before acknowledging a transition. Derive remaining time from elapsed timestamps, not the number of UI interval ticks. Clamp to 0–1500 seconds; never show a negative countdown. Use monotonic elapsed time during a process lifetime. On resume/relaunch reconcile persisted wall time and detect significant clock reversals or conflicts; show a recovery choice rather than silently minting questionable credit.

**OF2-12 — Background and recovery:** Backgrounding or locking continues the logical countdown; pausing stops it. A suspended/killed application need not execute code at zero: the next reconciliation finalizes once using the calculated expiry instant, including its study date. Restore a paused session unchanged. Persist locally so network loss cannot break controls. A lifecycle interruption must never reset a session to 25:00 or duplicate completion.

**OF2-13 — Concurrency and synchronization:** Permit one nonterminal session per account. Enforce ownership and uniqueness in canonical storage, with revision checks and idempotent operation IDs for start/pause/resume/end/complete. Offline starts are provisional; on reconciliation an overlapping session from another device triggers a visible conflict and preserves both records for resolution without double credit. Default conflict policy keeps the earliest canonical accepted session; the other is marked ended without credit. Explain this on reconciliation. Unsynced credit is labelled pending and never presented as server-confirmed.

**OF2-14 — Notifications:** Request notification permission only when the user opts into a session-completion reminder. Schedule against the current expiry and cancel/reschedule on pause, resume, or end. Denial leaves the timer usable. Notification delivery never creates credit or defines elapsed time. Foreground completion announces once without repeated second-by-second screen-reader announcements. Actual locked/background/closed-app notification support must be verified on each platform before making delivery claims.

## Proposed data contract

Logical records below are implementation requirements, not claims that database tables already exist. Follow existing backend migration and account policies when implementing.

| Record | Required data and constraints |
|---|---|
| Focus session | ID, account ID, optional course ID plus name snapshot, set ID, ordinal 1–4, duration 1500 seconds, status, accumulated active seconds, last resumed/expiry timestamps, completion/end timestamp, timezone snapshot, revision, created/updated timestamps |
| Study credit | Unique session ID, account ID, credited seconds (1500), effective completion instant, captured study timezone and local date; only a valid completed session can create it |
| Study preference | Account ID, daily-goal minutes (default 100), completion-reminder preference, revision |
| Pending operation | Unique operation ID, account ID, session ID, expected revision, transition payload and sync state; retry is idempotent and account changes cannot reroute it |

**OF2-15:** Enforce ownership outside the UI. Neither ordinary client mutation nor replay can edit a streak total, credit another account, or grant repeated credit. Session completion and credit creation are atomic on canonical storage. Persist only necessary study data; no device usage monitoring or collection of other applications' activity.

## Reference fixture and resolved ambiguities

Use Applied Physics, 25-minute duration, session 3 of 4, and 18:42 remaining. Elapsed time is 6:18 (378 seconds), so the specified ring is 25.2% filled. Two previously completed sessions contribute 50/100 minutes; completing the third produces 75/100. The image's near-half goal bar is therefore accurate before completion.

R2's weekday row and “7 day streak” do not unambiguously describe seven completed dates. Use the shared rolling-date rule instead of reproducing contradictory indicators: a seven-day streak ending today shows seven checks. If today is still unqualified and yesterday ended a seven-day streak, show the still-current count and today's outlined empty circle. R1 and R2 are separate review fixtures, not evidence that their dates/course data must be identical.

## Acceptance and exit gate

- **OF2-AC01:** From Overview, start Applied Physics; verify 25:00, running action, and initial set ordinal. Restore the R2 fixture with 18:42 / 3 of 4 / 50 of 100 and correct ring arithmetic.
- **OF2-AC02:** Pause at 18:42, wait 60 seconds, resume; still 18:42 before resuming. Multiple taps do not create multiple sessions or transitions.
- **OF2-AC03:** Background a running timer for 120 seconds and return; remaining time has decreased by 120 seconds within one second display tolerance. Kill/relaunch and locked-device expiry reconcile without duplicate completion.
- **OF2-AC04:** Completion adds exactly 25 minutes once across retries and devices; 50 becomes 75. End early adds zero; cancel confirmation preserves the timer. A goal exceeded by completion shows the real total with a full bar.
- **OF2-AC05:** Complete a session across midnight and a daylight-saving transition; its calculated completion instant determines the correct captured study date. Changing timezone later does not move historical credit. Clock reversal invokes recovery.
- **OF2-AC06:** Offline pause/resume/end work and survive restart. Reconnect retries safely. Competing devices resolve the documented single-session conflict; one account cannot read or modify another's records.
- **OF2-AC07:** After four completions, show set completion; a new set restarts at 1 without resetting today's goal/streak. A session without a course works and archived course history remains readable.
- **OF2-AC08:** Notification allowed/denied, paused/rescheduled/cancelled reminders, and completion while closed are checked on actual iOS and Android builds. Delivery failure cannot alter study credit.
- **OF2-AC09:** Overview and Focus display identical derived totals after completion/resume/sync. Empty, loading, failed save, pending sync, and lost membership/account states remain truthful.
- **OF2-AC10:** Large text, screen reader, reduced motion, small screen scrolling, contrast, and minimum touch targets pass. The timer exposes an accessible remaining-time value without announcing each tick.

Completion requires these checks, visual comparisons to R2's inner screen, existing lint/typecheck, and domain/lifecycle/privacy test evidence. Native lifecycle checks cannot be replaced by a browser-only timer demonstration.
