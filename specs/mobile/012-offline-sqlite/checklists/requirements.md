# Offline SQLite implementation tracker

Updated: 2026-10-14. This file tracks verified work, not intentions.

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

## User-confirmed approach: 2026-10-13

- [x] Specify read cache for timetable, deadlines and canonical planner-based exams before offline write rollout.
- [x] Specify a durable write queue with atomic local saves, restart recovery and reconnect synchronization.
- [x] Specify device-generated entity UUIDs and separate mutation UUIDs; unchanged retries reuse the mutation UUID and payload with server deduplication.
- [x] Specify OS-scheduled local personal reminders that do not depend on internet or cloud acknowledgement.
- [ ] Verify cached timetable/deadline/exam reads after a native airplane-mode cold restart on Android and iOS.
- [ ] Verify one cloud mutation after an offline save, app restart and repeated reconnect retries on real devices.
- [ ] Verify local reminder delivery without internet while backgrounded/closed, subject to supported OS conditions and permissions.
- [x] Verify reminder edits/completion/deletion and sync-revision changes reconcile stable IDs without stale/duplicate jobs in portable scheduler tests; physical offline delivery remains pending.

The checked items in this section confirm the specification, not runtime completion. Implementation evidence remains in the phase checklists below.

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

- [x] Audit all existing personal mutation RPC contracts; see `../phase-3-4-verification.md` (2026-10-13).
- [x] Distinguish entity identity from stable mutation UUID; store/worker and RPC identity tests.
- [x] Add owner-scoped atomic server mutation receipts where missing; additive migration and PGlite tests, not yet deployed.
- [x] Define payload/revision/version, duplicate retry and account-lifetime receipt retention contracts.
- [x] Preserve old-client RPCs and RLS/ownership checks; backend migration-chain tests and explicit `expected_owner` binding.
- [x] Implement single worker, dependency order and bounded retry/backoff; portable worker tests.
- [x] Add foreground/connectivity/token-refresh/manual triggers without promising closed-app sync; native lifecycle source, device acceptance pending.
- [x] Atomically reconcile acceptance and replay remaining local operations; SQLite integration tests.
- [x] Pull validated snapshots without dropping pending edits; lost-ack and dependent-edit tests.
- [x] Preserve server tombstone checks and reject older acknowledgements after newer deletion snapshots; backend/local tests.
- [x] Implement auth-paused, rejected, transient-error and conflict states.
- [x] Preserve base/local/remote conflict data and explicit resolution; store tests and Sync status screen, device UI acceptance pending.
- [x] Simulate timeout-after-commit, worker restart before acknowledgement, delayed response and competing edits in portable tests.
- [ ] Verify those failure/conflict scenarios end to end on two real devices.
- [x] Verify unavailable protocol/unsupported payload preserve pending work in worker tests; hosted deployment acceptance pending.
- [ ] Phase 3 exit gate passed with evidence.

## Phase 4: courses and planner

- [x] Courses and periods use native SQLite reads/atomic saves; Google-workspace provider integration.
- [x] Tasks/deadlines use native SQLite reads/atomic saves; planner provider integration.
- [x] Offline course + dependent exam task survives database close/reopen and syncs once in the production-store test.
- [ ] Verify the same course/task flow after native force-stop/relaunch.
- [x] Timetable recurrence, historical snapshots and overlap reducers reused; existing domain tests pass.
- [ ] Archive, restore, completion and deletion behavior verified offline.
- [x] Exams use canonical local planner records without duplicate storage; exam projection and sync tests.
- [x] Date-only, timed and timezone semantics preserved through existing reducers and regression tests; native acceptance pending.
- [x] AI turn/undo entry points block when local study operations are pending; reconciled provider refresh retains local intent.
- [ ] Two-device end-to-end courses/tasks acceptance passed.
- [ ] Phase 4 exit gate passed with evidence.

## Phase 5: remaining features

- [x] Native attendance marks and corrections use the queued planner document; dated correction survives DB reopen and syncs in dependency order in the portable test. Physical-device acceptance remains pending.
- [x] Native Google grading rules, marks and goals save through the SQLite queue; offline course dependency, restart, exact marks and rule-version test passed. Physical-device acceptance remains pending.
- [x] Native Focus uses the shared SQLite queue; one-time legacy journal cutover preserves operation IDs/order and credits. Close/reopen, retry and interrupted/invalid import tests pass; device acceptance pending.
- [x] Native profile appearance/timezone/display fields save locally; pending edits survive profile refresh and lost acknowledgement in the production-store test.
- [x] Local planner reminders reconcile edits, completion/source removal and timezone/instant changes using stable OS identifiers; 5 scheduler tests, physical-device acceptance pending.
- [x] Notification permission/scheduling errors remain separate from committed record saves and expose manual retry; device failure-path acceptance pending.
- [ ] Overview derives personal summaries locally; room errors are isolated.
- [ ] AI/room offline connection states verified.
- [ ] Exam preparation integration assessed against 011 implementation; record implemented/deferred status without claiming missing UI is done.
- [ ] All implemented personal features pass cold-start airplane-mode acceptance.
- [ ] Phase 5 exit gate passed with evidence.

## Phase 6: recovery and release

- [ ] Sync status, pending counts, last-sync time, retry and conflict UI implemented.
- [x] Unsynced sign-out exposes cancel/sync/review/explicit discard choices; native UI implemented, physical acceptance pending.
- [x] Sign-out invalidates owner leases, checks pending work after the write barrier, clears owner SQLite/cache/reminders, and stops the worker. Pending-refusal and owner-scoped cascade tests pass; native OS cancellation acceptance pending.
- [x] Persistent cleanup marker blocks account opening/switching until cleanup retry succeeds; source integration implemented, process-kill/device acceptance pending.
- [ ] Account deletion and bulk reset cannot replay stale queued writes.
- [ ] Non-destructive disk-full/corruption/schema recovery verified.
- [x] Account screen explains unsynced work is not backed up and can be lost on uninstall/storage clearing.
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
| 2026-10-13 | Phase 3 sync and Phase 4 core saves | `src/lib/offline/sync-*`, `src/app/sync-status.tsx`, native course/planner providers, `tests/offline-sync.test.ts`, backend offline-sync migration/tests; [detailed evidence](../phase-3-4-verification.md) | SQLite schema 2, atomic queue/replay, account binding, exact backend receipts and conflict review implemented. 83 mobile tests, backend tests, lint/typecheck and Android/iOS/web exports pass. Hosted migration, physical-device tests and offline removal controls remain pending; phase gates are not complete |
| 2026-10-14 | Offline personal reminders | `src/features/planner/reminder-{provider,schedule,reconciler}.ts*`, `schedule-platform.*`, `tests/planner-reminders.test.ts` | Stable native schedule IDs now follow trigger instant/timezone rather than cloud revision. Edits/completion/removal, restart deduplication, scheduling failure retry, capacity, account-switch cancellation and unrelated-notification preservation are tested. 88 mobile tests, lint/typecheck and Android/iOS/web exports pass. Physical offline delivery remains pending |
| 2026-10-14 | Offline grading and attendance writes | `src/features/grading/provider.tsx`, planner provider, `tests/offline-sync.test.ts` | Native Google grading saves now commit to SQLite/outbox, with academic dependencies. Portable tests close/reopen DB, sync course/versioned rule/exact marks once, and replay dated attendance correction after its class. Real-device acceptance remains pending |

For future entries include commit/file references, exact commands and results, backend environment, platform/build/device when applicable, and remaining issues. Do not include secrets or personal data.
