# Phase 1 — Overview refresh and study foundation

Status: implemented in this workspace; visual and native acceptance remain open. Requirement prefix: OF1. Depends on the existing mobile identity, planner, attendance, rooms, and theme foundations. Read the [shared contract](README.md) first.

## Outcome

Give a student an accurate, scannable answer to “What matters today?” using R1's hierarchy. Deliver the study read model and reusable streak UI before Phase 2 supplies real session credit. A new user sees zero progress; visual fixtures are isolated from production.

## Screen and interaction requirements

| ID | Requirement |
|---|---|
| OF1-01 | Align logo/name, notification bell, and initials avatar in one header. Bell opens the existing notifications screen and shows a dot only for unread items; its accessible label includes the count. Avatar opens the existing profile. Derive initials from the actual name with a neutral fallback. |
| OF1-02 | Show localized uppercase date, “Your day, in focus.”, and a time-appropriate greeting using the preferred first name. Default greeting periods: morning 05:00–11:59, afternoon 12:00–16:59, evening otherwise, in the study timezone. Missing name receives neutral copy. |
| OF1-03 | Place one pale-mint streak card directly after the Classes today / Deadlines this week summary row and before Overdue (or Coming up when there is no overdue work), matching the placement reference supplied on 2026-10-11. Include flame illustration, singular/plural day count, “Daily study streak,” and seven dated indicators. Zero state reads “Start your study streak.” Use the existing Start focus / Resume focus action to open the implemented Focus route. Keep study loading, unavailable, pending-sync, and retry feedback adjacent to this card. Render the study section independently of planner readiness so planner loading or failure never hides it. Never expose a dead navigation control. |
| OF1-04 | Match the dark next-class card: eyebrow, countdown pill, serif course title, time/location row, divider, course-code chip, and circular arrow. Reuse canonical next-occurrence selection. Arrow opens the existing class destination. Running classes show “In progress”; cancelled/archived occurrences are excluded according to existing planner rules. Missing room/code uses honest fallback copy. |
| OF1-05 | Use two balanced summary columns with a fine vertical divider. Show classes today and incomplete deadlines this week using existing planner definitions. Two-digit formatting is decorative for values below ten; never truncate larger values. Taps open the corresponding filtered timetable/deadlines screens. |
| OF1-06 | “Coming up” shows the earliest two incomplete upcoming deadlines, sorted by due instant then stable ID. Rows include date tile, title, course, and time. “Tomorrow” is based on study-calendar date, not elapsed 24 hours. “View all” opens deadlines. Surface overdue work separately with a count/link; do not hide it to match the reference. |
| OF1-07 | Show the highest-risk relevant attendance course using existing exact calculation and risk selection rules. Include course, percentage, minimum, warning icon and arrow; tapping opens that course's attendance. Unknown data does not become 0%. Hide a warning when no course qualifies. Preserve existing higher-priority shortage treatment. |
| OF1-08 | Show “Together, on track,” room name, member avatars, completed/total tasks, progress bar/percentage, and next practice event. Use real membership and canonical task/event data. Room title and “Open room” open the displayed room. Choose the room with the soonest future event, otherwise most recently active, with stable ID tie-break. Zero tasks shows “No tasks yet” with an empty bar; missing event omits its row. |
| OF1-09 | Keep Overview, Timetable, Deadlines, Rooms, and More navigation; More uses the existing workspace destination. Selected Overview has mint treatment. Preserve existing Academic progress content below the reference-led stack so this visual refresh does not remove existing functionality. |
| OF1-10 | Recompute time-sensitive values on resume, minute boundaries while visible, and study-date rollover. Load sections independently, support retry, and label cached/stale data. Keep final room/progress content reachable above bottom navigation. |

## Study foundation and integration

**OF1-11:** Define an account-scoped study summary contract containing today's credited seconds, daily goal minutes, current streak, seven dated qualification flags, and loading/stale/error state. Summary values derive from the completed-session ledger defined in Phase 2; no independently editable streak counter. Phase 1 may have an empty ledger and default goal, but must distinguish a successful empty read from a failed read.

**OF1-12:** Extract a shared streak component for the horizontal Overview variant and compact Focus variant. Both consume the same dates and qualification calculation. Use isolated populated fixtures for design review. Phase 1 has no session creation UI and no fabricated production credit.

Likely implementation touchpoints: existing Overview route, theme tokens, shared UI components, planner/attendance/room summaries, and a new study domain outside the route directory. This is a proposed boundary, not an instruction to rewrite stable providers.

## Reference fixture

Freeze Tuesday 2026-10-06 at 09:35 in a named study timezone for visual review: Sara; seven qualifying dates ending today; Calculus II / MATH201 / Room B-204 / 10:00–11:30; 25 minutes until start; two classes today; three incomplete deadlines this week. Visible rows: Database schema / Database Systems / Oct 7 at 17:00, and Calculus quiz / Calculus II / Oct 8 at 10:00. Include a third later deadline so the weekly count is real. Attendance 14/18 displays 77.8% against 75%. Campus Sustainability has 3 of 6 tasks complete (50%) and practice Thursday at 18:00. Avatars display SA, AK, MC, OH. These are test records only.

## Acceptance and exit gate

- **OF1-AC01:** Populated fixture reproduces the reference's hierarchy, card treatment, content, and selected navigation at 390 logical-unit width; layout remains usable at 320/430 and large text.
- **OF1-AC02:** Every visible navigation action opens the correct existing destination and filter; notification state matches unread records.
- **OF1-AC03:** No classes, no deadlines, no room, missing attendance, and zero study history each produce purposeful independent states without sample records.
- **OF1-AC04:** Midnight, tomorrow labels, class start/end, cancellation, deadline completion, room task changes, and attendance changes update summaries correctly without restart.
- **OF1-AC05:** Offline or failed study reads do not display a misleading zero streak; retry succeeds without resetting other modules.
- **OF1-AC06:** The shared streak calculation passes zero, first day, seven consecutive days, missed yesterday, incomplete today, and timezone-history cases. Production cannot access fixture credit.
- **OF1-AC08:** Exactly one Overview streak card appears after the summary counts and before Overdue; with no overdue work it precedes Coming up. It remains visible when the planner is loading or unavailable, with study feedback adjacent. Start focus / Resume focus opens Focus. Preserve the mint card, small flame, seven dated indicators when history is available, and existing accessible labels. Overview shows only ?Daily study streak? as its header, with no large history/status heading; keep the day row and Start focus / Resume focus action unchanged.
- **OF1-AC07:** Screen-reader order follows visual order; interactive icons have labels; orange warnings and circles do not rely on color alone; bottom navigation never hides content.

Phase 1 is complete only after these outcomes and required lint/typecheck checks have evidence. A functional Focus timer is deliberately delivered by Phase 2.
