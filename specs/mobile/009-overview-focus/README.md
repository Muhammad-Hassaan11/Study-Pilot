# Overview, Focus, and account controls: phased specification

Created: 2026-10-10. Status: implemented in this workspace; release acceptance remains open. See [verification](verification.md).

This plan originally defined two phases for the attached images: **R1**, the full-height StudyPilot Overview, and **R2**, the Focus session inside a phone mockup. Phase 3 was added on 2026-10-11 at the user's request. It adds removal controls, Google-only access, and optimization. It does not renumber the existing eight mobile phases. Existing rules apply except where Phase 3 explicitly supersedes guest access and room-deletion ownership rules.

| Phase | Specification | Deliverable |
|---|---|---|
| 1 | [Overview refresh and study foundation](phase-1-overview.md) | Reference-aligned daily dashboard, reusable streak component, truthful study data contract |
| 2 | [Focus sessions and daily goals](phase-2-focus.md) | Durable timer, course selection, pause/resume/end, daily goal and streak integration |
| 3 | [Removal controls, Google-only access, and optimization](phase-3-controls-auth-optimization.md) | Timetable removal, room-owner deletion, course archive/delete, guest retirement, migration, and measurable performance |

## Image analysis

**R1 — Overview:** Warm ivory background; dark navy serif headlines; restrained sans-serif labels; mint cards and selected navigation; orange attendance warning. The hierarchy is brand/bell/avatar, date, oversized two-line greeting, dark next-class card, two summary counts, seven-day streak (placement updated 2026-10-11), overdue work when present, upcoming deadlines, attendance warning, room progress, and five-tab navigation. Fine dividers and generous spacing carry the layout rather than shadows. The selected Overview tab uses a mint rounded background. The screen must scroll; the reference is not a fixed device-height layout.

**R2 — Focus:** A compact, distraction-light stack with back/title/overflow, small section label, serif motivational heading, course selector, dominant circular countdown, session ordinal, full-width pause action, quieter end action, daily-goal panel, streak panel, and reassurance footer. The phone frame, outer “FOCUS SESSION” heading, and surrounding presentation artwork are not application UI. Its running state reads 18:42 remaining of 25 minutes, session 3 of 4, with 50/100 study minutes already credited.

Both screens share the same visual language. R1 emphasizes planning and navigation; R2 emphasizes a single ongoing activity. The images establish appearance and sample content, but do not establish timer persistence, streak eligibility, synchronization, break rules, or notification behavior. Those are explicitly adopted defaults below.

## Existing implementation and reuse

Inspected `src/app/overview.tsx`, the mobile route inventory, theme tokens, and prior mobile specs. Overview already integrates planner, attendance, grading, rooms, and notifications. Existing fonts are DM Serif Display and DM Sans. No Focus route or study-session/streak implementation was identified in the inspected mobile source. Reuse existing providers and canonical records; do not recreate academic or room modules. The older frontend spec's starter-only description is historical, not the current implementation baseline.

## Shared visual contract

- Reuse existing theme tokens: ivory `#FAFAF4`, ink `#091C30`, teal `#103747`, mint `#DCF3E2`, and muted blue-gray `#52677A`. These are current project values and approximate reference matches, not exact colors sampled from the images. Add semantic orange warning tokens after contrast review.
- Use DM Serif Display for editorial headings and large numerals; DM Sans for labels, metadata, controls, and body text. Starting sizes in logical units: hero 40–44, section 24–28, body 16, metadata 13–14, countdown 52–60. Tune by visual comparison rather than scaling raster pixels directly.
- Use 20–22 horizontal insets, 16–24 section gaps, 14–20 card radii, thin borders, and minimum 48-by-48 interactive targets. Decorative orbit lines are noninteractive and hidden from accessibility APIs.
- Support 320, 390, and 430 logical-unit widths, short screens, safe areas, enlarged text, light/dark/system appearance, and reduced motion. Allow streak/metadata layouts to wrap without shrinking essential text below readable sizes.
- All loading, empty, offline, error, paused, completed, and unavailable states are designed states. Never substitute demo values for missing user data. Isolate errors to their module.

## Shared study rules (adopted defaults)

1. Only completed Focus sessions earn study credit in this scope. A completed session contributes its configured duration; early-ended sessions remain history records but earn zero goal/streak credit. Paused time earns no credit. The UI explains this before an early end.
2. A qualifying streak day contains at least one completed session. The current streak counts consecutive qualifying study dates ending today, or yesterday while today is still open. Otherwise it is zero. Daily-goal completion is not required.
3. Use the profile study timezone. Capture its timezone and local completion date when credit is created; later timezone changes never reassign historical credit. Sessions crossing midnight credit the completion date. Today/weekday labels update on resume and date rollover.
4. Daily goal defaults to 100 minutes. Phase 2 allows whole-minute values from 25 to 480, in steps of 5. Progress uses credited seconds, caps the bar at 100%, and shows the actual total above goal. Changing a goal changes the target, not past session credit.
5. The seven circles represent the rolling seven study dates ending today, oldest first. Completed dates show checks, unqualified past dates remain empty, and today has a distinct outline and accessible label. Weekday initials alone are not accessible names.
6. A study-session ID can create credit only once. All data is account scoped. Phase 3 requires Google-authenticated accounts throughout the released product; legacy guest data is handled only through its restricted migration flow. Sign-out clears visible account data and queued operations cannot write into a different account. Existing account recovery/deletion policies extend to the new records.

## Scope limits and delivery evidence

No app code, database migration, dependency change, EAS build, store submission, or deployment is requested by this specification. No AI coaching, distraction blocking, automatic attendance, social leaderboard, music, or public study rooms are added. Automatic Pomodoro breaks and customizable session durations are outside these two phases.

Each phase must provide requirement-to-test evidence, populated and empty visual captures, accessibility checks, and actual iOS/Android lifecycle evidence where applicable before implementation is called complete. See each phase's acceptance cases. Existing mobile lint and typecheck commands remain required project checks.
