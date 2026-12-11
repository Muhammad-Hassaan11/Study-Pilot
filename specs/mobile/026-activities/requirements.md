# Activities - Requirements and Acceptance

**Baseline:** approved images dated 2026-11-25; see [design](design.md).

## Requirements

| ID | Requirement |
| --- | --- |
| REQ-ACT-001 | Choose Run/Walk/Cycle/Hike with radio cards and Continue. |
| REQ-ACT-002 | Request location only after an explicit tracking action; denial supports manual entry/settings. |
| REQ-ACT-003 | Record timestamped validated GPS points in segments while active. |
| REQ-ACT-004 | Live row: Distance, Elapsed, Avg pace (Avg speed for Cycle). |
| REQ-ACT-005 | Upper-right icon Pause/Resume preserves the session and route. |
| REQ-ACT-006 | Keep elapsed and moving time separate; pause excludes distance and moving time. |
| REQ-ACT-007 | Upper-left signal icon exposes GPS quality and unavailable/weak states accessibly. |
| REQ-ACT-008 | Restore interrupted sessions using the approved Recovery screen. |
| REQ-ACT-009 | Finish/save/retry of one draft cannot create duplicate activities. |
| REQ-ACT-010 | Result shows route and distance/moving-time/average summary; Detail shows splits when available. |
| REQ-ACT-011 | View/filter/rename/annotate/delete saved activities. |
| REQ-ACT-012 | Owner-only routes and records; sharing requires explicit action. |
| REQ-ACT-013 | Manual entry validates type, date, positive distance/duration and optional note up to 280 characters. |
| REQ-ACT-014 | Later watch/health adapters preserve source provenance and do not silently overwrite GPS records. |
| REQ-ACT-015 | ~~Home matches E~~ **Superseded 2026-11-26 by REQ-ACT-028 (Weekly Bloom).** |
| REQ-ACT-016 | First use is genuine zero; loading/error differs from empty; week totals agree with chart. |
| REQ-ACT-017 | ~~Home location toggle~~ **Removed 2026-11-26 (owner).** Location permission is requested only when the student starts tracking. |
| REQ-ACT-018 | Pre-run has Type selector, full map, upper-left signal icon and bottom Start action. |
| REQ-ACT-019 | Finish always opens Finish this run? with Finish and save / Keep recording. |
| REQ-ACT-020 | Home Recent "See all" opens History; the three record badges open Records. |
| REQ-ACT-021 | Records derive from qualifying data; missing 5 km record has an explicit empty label. |
| REQ-ACT-022 | Story starts Classic; supports Film Print, Field Notes, Night Signal and Map/My photo/Route only. |
| REQ-ACT-023 | Story styles retain actual route shape/gaps and metrics; no-route activities use a stats fallback. |
| REQ-ACT-024 | Recovery order is app bar, metrics, device status, map, heading/subtitle, Save draft, Discard draft. |
| REQ-ACT-025 | Save/discard/delete/edit refresh relevant history, totals and records; discard requires confirmation. |
| REQ-ACT-028 | **Home = Weekly Bloom** (owner-approved mockup 2026-11-26): seven petals (Sun at top, clockwise) sized by each day's distance, value and day letter on active petals, rest days as faint petals, today outlined; centre shows week km, count and moving time; Start activity; Recent (3, with the real route squiggle, See all); three round badges (longest run, fastest 5K, total km — "—" when none). Light and dark themes follow the app theme. No streak, no location toggle. |
| REQ-ACT-029 | Activities lives inside Wellness: a card at the bottom of Wellness (mini bloom + week km) and a row under the Wellness group in More; no separate Activities group. |
| REQ-ACT-030 | Result after finishing: no "saved" banner; route, stats, **View details** and **Share story**; Back and Home icons in the top-right corner (also on Share story). |
| REQ-ACT-031 | Share story is a full 9:16 card with four layouts — Classic (title, route over background, stats strip), Film Print (paper frame, serif stats), Field Notes (big serif title, duotone photo, maroon stats bar), Night Signal (large stats on top) — each with Map / My photo / Route only backgrounds and Distance · Moving time · Avg pace. |
| REQ-ACT-026 | Map tiles come from a keyed provider set in `.env.local` (`EXPO_PUBLIC_MAP_TILE_URL`, default MapTiler streets-v2 @2x), never from OpenStreetMap's volunteer servers (they block apps) or keyless CARTO (now watermarked "API key required"). Without a key the map says "Map tiles unavailable" and still draws the route. The key is never committed. |

## Acceptance scenarios

1. **First use (015-017):** a new account sees E with 0.0 km, 0 activities, baseline/day labels
   and no fake bars. Each accordion has a meaningful empty state. Existing history survives
   an empty current week. A load failure does not show a false zero.
2. **Home navigation (015,020):** tapping each section expands content in the page; the View
   all actions open the approved History/Records pages. A history row opens Detail.
3. **Permission and start (001-003,007,017-018):** enabling location or starting the flow asks
   for access if needed. Denial offers manual entry; permission without a valid fix does not
   falsely show green GPS readiness. Start opens recording with the selected type.
4. **Record and pause (004-007):** after two paused minutes distance and moving time are unchanged,
   elapsed increases by two minutes, and Resume continues the same session without bridging
   movement during pause. Test icon labels and touch targets.
5. **Finish (009,019):** Finish from recording or paused opens the sheet. Dismiss restores the
   prior state; Keep recording resumes. Repeated Finish and save produces exactly one result.
6. **Recover (008-009,024-025):** kill/reopen during a recorded run. Show the last persisted
   metrics and split route, device status and exact approved recovery copy. Save draft
   finalizes that recorded portion; back preserves it; confirmed discard deletes it.
7. **GPS/offline (003,007):** an impossible point is excluded; lost fixes create a gap. A field
   loop keeps its real bends. Network loss keeps recording; missing tiles do not invent a map.
8. **Result/detail (010-011):** a 2.40 km, 900-second moving session displays 6:15/km.
   Full-km split durations plus the partial duration sum to the saved moving duration.
9. **History/records (020-021,025):** filters, dates, summaries and record eligibility use real
   saved data. Removing the best run recomputes records. A short run creates no 5 km best.
10. **Manual (013):** reject invalid distance/duration/date and notes over 280 chars. Save
    valid values once, derive average metrics, mark manual source and fabricate no route/splits.
11. **Story (022-023):** cycle all filters and backgrounds on one session; route shape, gaps,
    values and selected photo survive styling. No-route entry has a usable stats preview.
    Cancel sharing leaves the activity unchanged and publishes nothing.
12. **Privacy (012):** another account cannot read a route by knowing its ID. Account switching
    never exposes the prior account's draft, photo or record data.

## Non-functional acceptance

Support 320 logical pixels, safe areas, large text, keyboard/screen readers where applicable,
44-pixel touch targets and reduced motion. Keep recording local and durable during offline
use; do not log routes, health content or credentials. Real Android background/interruption
tests are required before release. Health data must not be presented as medical diagnosis.
