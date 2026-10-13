# Offline SQLite implementation tracker

Updated: 2026-10-13. This file tracks verified work, not intentions.

`[x]` means the exact item is evidenced. `[ ]` means pending or not yet verified. Existing source evidence is separate from new implementation and runtime verification. Add a date, file/test reference and outcome when checking an implementation item. Never check an entire phase just because its code exists.

## Existing baseline: source inspection only

- [x] Expo SDK 57 identified in `mobile/package.json`.
- [x] AsyncStorage, expo-network and expo-notifications already declared.
- [x] Device academic storage found in `src/features/courses/device-store.ts`.
- [x] Direct Supabase account paths identified in courses/planner/grading providers.
- [x] Cached-profile expiry limitation identified in foundation provider.
- [x] Focus local state and pending operations identified in study provider.
- [x] Existing account-scoped sign-out cache removal identified.
- [x] Exams confirmed as planner projections, not a separate exam database.
- [x] Phased offline specification and acceptance matrix written.

These checks do not mean SQLite has been installed or complete offline use is available.

## Phase 1: package and database

- [x] Recheck SDK documentation and package-manager lockfile.
- [x] Install compatible `expo-sqlite` in `mobile`; update lockfile.
- [ ] Verify native binary/module compatibility and platform boundaries.
- [x] Create database initialization and versioned migrations.
- [x] Add owner-scoped documents, outbox, conflict, import, and notification tables/indexes.
- [x] Implement parameterized local save/outbox transaction primitive; provider integration remains in later phases.
- [ ] Handle initialization, corruption, schema incompatibility and disk-write errors.
- [x] Verify migration rollback and repeat startup in the portable schema test; native runtime remains pending.
- [ ] Verify database persistence after Android and iOS cold restart.
- [x] Verify existing mobile web build exports successfully; runtime regression remains pending.
- [ ] Phase 1 exit gate passed with evidence.

## Phase 2: account access and migration

- [x] Separate cached local workspace access from cloud token validity in native account initialization; device acceptance pending.
- [ ] Require online Google verification for initial onboarding.
- [ ] Add owner-isolated repositories and stale-response cancellation.
- [x] Track per-domain initial download completeness for academics, planner and grading cache.
- [ ] Protect local pending work during initial downloads.
- [x] Implement validated, repeatable legacy device snapshot migration when opening the existing migration screen; live writer cutover remains pending.
- [x] Preserve device IDs/revisions and raw Focus pending-operation order/IDs in that snapshot.
- [x] Preserve explicit device-to-Google import ownership checks; SQLite snapshot stays under the device owner.
- [ ] Stop old storage writers before enabling SQLite writers.
- [x] Retain legacy AsyncStorage source; snapshot migration does not remove it.
- [ ] Verify first-launch offline, expired-token offline, interrupted import and account isolation.
- [ ] Phase 2 exit gate passed with evidence.

## Phase 3: synchronization

- [ ] Audit all existing personal mutation RPC contracts.
- [ ] Distinguish entity identity from stable mutation UUID.
- [ ] Add owner-scoped atomic server mutation receipts where missing.
- [ ] Define payload/revision/version, duplicate retry and receipt retention contracts.
- [ ] Preserve old-client compatibility and RLS/ownership checks.
- [ ] Implement single worker, dependency order and bounded retry/backoff.
- [ ] Add foreground/connectivity/manual triggers without promising closed-app sync.
- [ ] Atomically reconcile acceptance and replay remaining local operations.
- [ ] Pull validated snapshots without dropping pending edits.
- [ ] Handle deletion markers and avoid resurrection.
- [ ] Implement auth-paused, rejected, transient-error and conflict states.
- [ ] Preserve base/local/remote conflict data and explicit resolution.
- [ ] Verify timeout-after-commit, crash-before-ack, delayed response and two-device conflicts.
- [ ] Verify backend protocol unavailable/unsupported payload recovery.
- [ ] Phase 3 exit gate passed with evidence.

## Phase 4: courses and planner

- [ ] Courses and periods read/write SQLite on native.
- [ ] Tasks/deadlines read/write SQLite on native.
- [ ] Offline course + dependent task survives restart and syncs once.
- [ ] Timetable recurrence, historical snapshots and overlap rules preserved.
- [ ] Archive, restore, completion and deletion behavior verified offline.
- [ ] Exams use canonical local planner records without duplicate storage.
- [ ] Date-only, timed and timezone semantics preserved.
- [ ] AI mutations reconcile/block safely when local planner work is pending.
- [ ] Two-device end-to-end courses/tasks acceptance passed.
- [ ] Phase 4 exit gate passed with evidence.

## Phase 5: remaining features

- [ ] Attendance edits/calculations and correction history work offline.
- [ ] Grades/GPA preserve exact arithmetic and versioned policy behavior.
- [ ] Focus SQLite cutover preserves sessions, pending work and credit rules.
- [ ] Profile appearance/timezone/display fields save locally.
- [ ] Local reminders reconcile edits, deletes, completion and timezone changes.
- [ ] Notification permission/scheduling errors do not discard record saves.
- [ ] Overview derives personal summaries locally; room errors are isolated.
- [ ] AI/room offline connection states verified.
- [ ] Exam preparation integration assessed against 011 implementation; record implemented/deferred status without claiming missing UI is done.
- [ ] All implemented personal features pass cold-start airplane-mode acceptance.
- [ ] Phase 5 exit gate passed with evidence.

## Phase 6: recovery and release

- [ ] Sync status, pending counts, last-sync time, retry and conflict UI implemented.
- [ ] Unsynced sign-out has cancel/sync/explicit discard choices.
- [ ] Sign-out clears owner SQLite/cache/reminders and stops in-flight work.
- [ ] Failed cleanup blocks unsafe account switching.
- [ ] Account deletion and bulk reset cannot replay stale queued writes.
- [ ] Non-destructive disk-full/corruption/schema recovery verified.
- [ ] Local-only data loss limits explained without claiming cloud backup.
- [ ] Safe feature-flag rollout and rollback documented and exercised.
- [ ] Aggregate diagnostics exclude private content and credentials.
- [ ] A01-A20 acceptance results recorded, including real Android/iOS evidence.
- [ ] Performance dataset/device/results recorded against proposed targets.
- [ ] Lint and typecheck pass for implementation.
- [ ] Relevant mobile, backend and migration/sync tests pass.
- [ ] Native builds and mobile web regression checks pass.
- [ ] Release gate passed; no unresolved data-loss/account-isolation defects.

## Evidence log

| Date | Item/phase | Evidence | Outcome/limitations |
| --- | --- | --- | --- |
| 2026-10-13 | Existing baseline | Source files listed above and `mobile/package.json` | Source inspection only; no native runtime test |
| 2026-10-13 | Phase 1 package/schema/startup | `mobile/package.json`, `mobile/app.json`, `src/lib/offline/`, `src/app/_layout.tsx`; SDK 57 SQLite docs | SQLite ~57.0.4 installed; startup initializes SQLite on native and presents retry without resetting data on failure |
| 2026-10-13 | Phase 1 automated checks | `npm run typecheck`, `npm run lint`, `npm test` (73 passed), `expo export --platform web`, `expo export --platform android`, `expo export --platform ios` | Passed; lint/typecheck/tests rerun after storage primitive. Schema test checks rollback, reopen, repeated DDL. Native device tests remain pending |
| 2026-10-13 | Phase 2 cache and local account access | `src/lib/offline/cache.*`, `src/features/foundation/provider.tsx`, courses/planner/grading providers; `npm run lint`, `npm run typecheck`, `npm test` (74 passed); web/Android/iOS Expo exports | Native read-through owner cache and verified local profile fallback added. Schema test covers stale snapshots, pending projection and owner isolation. Offline writes and native acceptance remain pending |
| 2026-10-13 | Legacy device recovery snapshot | `src/lib/offline/legacy.*`, `src/app/migration.tsx`; final typecheck, lint, 74 tests, Android export | Validated device records copied transactionally under their original device ID with import marker; original AsyncStorage and explicit server import flow remain. Native runtime and live writer cutover pending |

For future entries include commit/file references, exact commands and results, backend environment, platform/build/device when applicable, and remaining issues. Do not include secrets or personal data.
