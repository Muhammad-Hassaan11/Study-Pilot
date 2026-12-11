# StudyPilot - Activities Specification

**Created / design approved:** 2026-11-25 (Asia/Karachi).  
**Status:** Implemented in the mobile app. Physical device verification is pending.

## 1. Boundary and scope

Activities is a primary destination separate from Wellness. It owns Run, Walk, Cycle and Hike
sessions, GPS routes, distance, elapsed/moving time, average pace/speed, splits, history,
personal records, manual entries and user-initiated Story sharing. Wellness owns health
summaries (steps, sleep, heart rate, blood pressure). Health/watch imports are later adapters;
phone GPS is the V1 recording source.

## 2. Approved screens and navigation

[design.md](design.md) is the visual source of truth and contains the approved image/panel register.
Home is **variant E only**. Sample metrics, street names and dates are illustrative.

Home -> Choose activity -> Location access if needed -> Full-map pre-run -> Recording.
Recording <-> Paused -> Finish confirmation -> Result -> Detail or Story editor.
Home accordions expose Recent, History and Personal records inline; View all links open the
dedicated History/Records screens. History entries open Detail. Location fallback opens Manual
entry. An interrupted local session opens Recovery before a new recording can start.

The approved screen IDs are 01-13 and 15. Weak GPS (14) is a functional state integrated into
the approved live layout; its old standalone mockup is not newly approved.

## 3. Functional requirements

- **ACT-001:** Select Run/Walk/Cycle/Hike and obtain permission plus a usable fix before starting GPS.
- **ACT-002:** Recording continues during network loss; local draft persistence is account scoped.
- **ACT-003:** Render preparing, recording, weak/unavailable GPS, paused, saving, saved and failed states.
- **ACT-004:** Validate GPS points, reject implausible jumps, preserve natural turns/loops and gaps.
- **ACT-005:** Live top row is Distance, Elapsed, Avg pace; Cycle uses Avg speed. Unknown values
  remain unknown. Summary pace = moving seconds / distance in kilometres.
- **ACT-006:** Pause freezes distance/moving time/average pace; elapsed includes pauses.
- **ACT-007:** Recover interrupted drafts and finalize saves idempotently; preserve data after failure.
- **ACT-008:** Routes and records are private by default; cross-account access is denied.
- **ACT-009:** Delete saved activity and route; update history, totals and records.
- **ACT-010:** Optional health/watch source adapters cannot silently overwrite phone GPS data.
- **ACT-011:** Story editor supports four filters and three backgrounds, with explicit export.
- **ACT-012:** Home E shows real current-week totals, chart, location toggle and inline accordions.
- **ACT-013:** Pre-run is full map with Type selector, compact signal icon and bottom Start action.
- **ACT-014:** Recording uses upper-map icon Pause/Resume, bottom Finish and confirmation sheet.
- **ACT-015:** Result, History, Detail, Personal records, Manual entry and Recovery follow their
  approved layouts and behaviors in design.md.

## 4. Lifecycle and calculations

A session follows preparing -> recording <-> paused -> saving -> saved. Failure retains a
recoverable draft. Reopening an interrupted recording offers Save draft or Discard draft.
Network loss alone is not an interruption. A recovered draft stores its last known elapsed
and moving totals; app downtime is not silently treated as exercise.

Route segments break at pause, loss of reliable GPS or interruption. Never connect across
gaps for distance or split calculations. Do not snap a field/trail route to the road network.
Moving time excludes explicit pauses and intervals without sufficient movement evidence.
Track elapsed separately. Unknown pace at zero distance is displayed as an unavailable value.
Split full kilometres using validated distance/time and show a final partial split as duration.

Home/weekly totals include saved GPS and manual activities and exclude drafts. Week runs
Sunday-Saturday in the user's local timezone; a session belongs to its start-date bucket.
Do not substitute sample data on first use. First use shows 0.0 km and an empty chart.
Current-week zero does not remove older history.

## 5. Data contract

Implementation must support the following fields; optional source adapters remain deferred.

| Data | Required fields / meaning |
| --- | --- |
| Session identity | id, owner, type, source, revision, status |
| Lifecycle | startedAt, endedAt, lastPersistedAt, elapsedSeconds, movingSeconds, pause intervals |
| Metrics | distanceMeters, optional averagePaceSecondsPerKm / averageSpeedKph |
| Route | ordered latitude/longitude/timestamp points, accuracy, optional altitude, segment identifier |
| Quality | rejected-point/gap metadata sufficient to avoid fabricated distance and splits |
| Presentation | title, optional private note (280 chars), local activity date for manual entries |
| Persistence | stable idempotency key; local durability and sync state separate from recording state |
| Optional health | steps, activeCalories, elevationGainMeters only when a real source exists |

Activity types: run, walk, cycle, hike. Source: phone-gps, manual; future health-connect/healthkit.
States: draft, recording, paused, saving, saved, failed, deleted.
Manual entries have no synthetic route or splits. Story styling is export configuration, not
a mutation of recorded metrics. Units are stored in metres/seconds and formatted for display.

## 6. Permissions and privacy

Request location only after an explicit tracking action (enable location, Allow location,
or entering the start flow), never merely opening Home. The app toggle cannot change the
OS location switch. Denial offers manual entry/settings. Map access and location access are
separate: saved detail remains readable without live GPS.

Persist drafts per account. Route data must not appear in ordinary logs or be shared with
rooms, AI or external services without an explicit user action. Export includes only the
chosen activity rendering. Prevent cross-account reads and clean up data on deletion.

## 7. Exclusions and completion

V1 excludes social feeds, leaderboards, public route discovery, turn-by-turn navigation,
automatic Strava synchronization, medical diagnosis and universal direct watch support.
Optional health metrics do not add extra cards to the approved live screen.

Completion requires the approved screen flow, independent arithmetic/lifecycle verification,
privacy checks and a real-device recording test. See [requirements](requirements.md),
[plan](plan.md), [tasks](tasks.md), [implementation status](implementation.md) and
[verification](verification.md). Design approval is not evidence of working app code.
