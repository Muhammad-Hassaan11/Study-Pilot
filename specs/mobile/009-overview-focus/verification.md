# Phase 9 implementation and release verification

Status: implementation in this workspace is ready for review; release acceptance remains open. No hosted migration, account cutover, native build, or store release was performed.

## Implemented

| Phase | Workspace result | Evidence |
|---|---|---|
| 9.1 Overview | Reference hierarchy, independent empty/loading states, next class, two deadline rows, attendance risk, room progress, and shared seven-day streak | Browser empty Overview capture at 390; mobile study and planner tests |
| 9.2 Focus | Durable 25-minute timer, local operation journal, canonical idempotent credit, pause/resume/end, goal and streak, optional completion reminder | Mobile study tests, backend study tests, Google-only browser Focus fixture at 18:42 / session 3 / 50 minutes |
| 9.3 Timetable and courses | Scoped single/series/subject removal, attendance preserve/void audit, archive/restore with eight-week overlap preview, typed course deletion and tombstones | Backend control tests for scope, attendance, same-name deletion, stale retry and restore conflicts |
| 9.3 Rooms | Verified owner, accepted transfer, owner-only typed deletion, immediate membership removal, scheduled cleanup, service-only audited resolution for unknown legacy owners | Backend control tests for ownership, transfer, deleted access, cleanup retry, and unresolved owner |
| 9.3 Google migration | Backend Google identity gate, restricted legacy inventory, linked/collision import, local device personal-data import, web Google OAuth and collision preview/commit | Backend access/import tests and web collision import test |
| 9.3 Optimization | Minute-aligned off-screen clocks, stopped background ticks, 30-second room polling, bounded 50-record room history pages, virtualized course/deadline rows, indexed room history | Code review and browser list smoke test; physical performance target remains unmeasured |

## Automated checks run on 2026-10-11

- Mobile: 60 domain tests, lint, and TypeScript check passed.
- Backend: 29 database tests passed with the full ordered migration chain in PGlite.
- Web: 51 tests, TypeScript check, and optimized Next.js build passed.
- Browser: Google-only Overview/Focus tests and course/deadline list smoke test passed. Captures are in the ignored `mobile/test-results` directory.
- `backend/setup-new-project.sql` was regenerated from all 16 migrations.

## Release gates still open

1. Apply the migration chain to a staging copy of populated data. Record guest inventory, `mobile_unresolved_room_owners()` output, course/room preview-versus-commit counts, and migration receipts. Resolve unknown owner rows with verified creation evidence through the service-only audit function.
2. Configure and test Google OAuth redirects on real iOS, Android, and web builds. Test cancellation, expiry, restoration, collision, and offline recovery. Disable hosted anonymous sign-up only after restricted legacy migration is available. The local auth configuration already disables new anonymous sign-ups.
3. Confirm the room cleanup job actually runs in the hosted database. The migration schedules a five-minute `pg_cron` job only when that extension exists; otherwise an operator must schedule `mobile_run_room_cleanup(20)` with service credentials. Monitor jobs past their 24-hour deadline and failed attempts.
4. Run the specified physical midrange Android and oldest-supported iPhone fixture: 100 courses, 300 series, 2,000 deadlines, 5,000 attendance records, 20 rooms, one room with 10,000 messages. Record a baseline and at least 30 release-build runs under 10 Mbps / 100 ms RTT for Overview latency, request counts, frame drops, action feedback, cleanup lag, and settled memory. No device performance target is claimed yet.
5. Verify screen reader, large text, reduced motion, and 320/390/430-width flows on actual devices. Check background/locked timer expiry and local notification permission/delivery on iOS and Android. Browser captures do not establish native lifecycle behavior.

The Phase 3 acceptance checklist remains open until these results are recorded. Source code and local tests alone cannot establish hosted cleanup timing or physical-device performance.
