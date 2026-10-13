# Implementation evidence — 2026-10-12

Phase 1 code is implemented; visual/native acceptance remains pending.

Implemented `/exams` behind the existing Google account route guard; canonical exam projection; five-day browsing and Today reset; next exam with calendar countdown; selected-day, upcoming, past, undated and completed groups; virtualized exam rows; editor links and Exam creation default. Primary tabs now expose Exams, with Rooms accessible through More. Datesheet reads existing planner data without a schema migration. Preparation controls remain absent until Phase 2 is implemented.

Checks run from `mobile/`:

- `npm.cmd run typecheck` — passed.
- `npm.cmd run lint` — passed.
- `node --experimental-strip-types --test tests/exams.test.ts` — 3 tests passed. Covered timed boundary, date-only behavior, completed/undated separation, exclusion of non-exams and archived courses, stable ties, no source mutation, display timezone, year rollover and leap-day countdown. Node reports the existing module-type warning.

Not verified: rendered comparison with the supplied image, browser interaction, Android/iOS behavior, screen-reader and large-text acceptance. Preparation schema, synchronization, checklist and progress bar remain Phase 2 work. Release checklist remains open. Existing unrelated workspace modifications were retained.
