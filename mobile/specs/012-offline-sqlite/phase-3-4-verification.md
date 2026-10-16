# Phase 3 and Phase 4 implementation evidence

Updated: 2026-10-13. Core sync and the courses/planner local-save path are implemented. These phases are **not release-complete**: hosted deployment, destructive offline controls and physical-device acceptance remain open.

## Implemented behavior

- Native Google workspaces read SQLite first. Periods, courses, personal tasks/deadlines, completion and the existing class/exception commands save their projection and durable operation together. Failed transactions publish neither half of the save. Web retains its existing cloud path.
- A downloaded domain is required before its first offline edit. Planner edits also require the downloaded academic workspace. New planner operations depend on pending academic operations; operations in one domain keep their local order.
- Exams remain planner deadlines with `type: Exam`. There is no separate exam table or duplicate schedule writer. Existing date-only, timezone, recurrence, overlap and history reducers remain the validation source.
- One worker handles the active account. Foreground, network recovery, token refresh, local saves and manual retry trigger it. This does not promise execution while the app is closed. Transient failures keep the immutable payload/UUID and use bounded exponential backoff with jitter. Authentication and unsupported protocol pause transmission. Rejected dependencies do not cause a polling loop.
- Accepted receipts, outbox removal and replay of remaining local intent commit atomically. A newer downloaded base wins over a delayed older acknowledgement. Unrelated changes can rebase after definitive revision rejection using a new UUID; dependent IDs are rewired in the same transaction. Same-record conflicts retain base/local/remote snapshots for review.
- Settings → Sync status lists pending work and offers retry. A conflict/rejection review downloads the current cloud record; applying or discarding rechecks that exact snapshot. Reapplying creates a new operation. Discarded prerequisites leave dependants needing explicit review.
- Owner leases invalidate stale work on account changes. The RPC additionally binds `expected_owner` to the authenticated user, protecting the interval between a client auth check and actual request dispatch.
- AI turns/undo, direct grading saves and personal account controls block while local queued study changes exist. Sign-out currently blocks pending work; the fuller sync/discard/cleanup flow is still Phase 6.

## RPC audit and new contract

Migration: `backend/supabase/migrations/202610130001_mobile_offline_sync.sql`.

| Existing RPC | Existing behavior | Versioned wrapper behavior |
| --- | --- | --- |
| `mutate_mobile_academics` | Domain revision and embedded operation receipts; archive/restore routed through controls | Same validation and tombstone restrictions, plus durable exact acceptance receipt |
| `mutate_mobile_planner_v2` | Planner rules, revisions, operation receipts and removed-target protection | Same rules; no alternate planner writer |
| `mutate_mobile_grading` | Immutable policy behavior, revision checks and operation receipts | Same rules; native grading queue cutover remains Phase 5 |
| `mutate_mobile_study` | Canonical session/credit logic and durable study operation identity | Same rules; existing Focus writer remains until Phase 5 |
| `save_student_profile` | Expected revision but no stable retry receipt | Wrapper adds atomic operation receipt; profile queue cutover remains Phase 5 |

`mobile_offline_sync(protocol_version, domain, operation_id, change, expected_owner)` accepts protocol 1. Owner is derived from `auth.uid()` and must match `expected_owner`; Google authorization remains mandatory. Entity identity remains `change.id` for academic/planner/grading changes and mutation identity is `change.operation`. Study already uses `change.id` for its operation identity.

The operation UUID is unique **per owner across domains**. A retry must match the original domain and JSON payload. Successful mutation and receipt commit together under the existing owner advisory lock. Duplicate retries return the exact stored `{protocolVersion, owner, operationId, domain, document}` result, even after later writes. Failed mutations leave no receipt. The client then reconciles newer snapshots instead of treating an old receipt as the latest cloud state.

Receipts are retained for the account lifetime; there is no retry TTL or pruning job. Account deletion cascades them. Adding retention later requires an explicit old-operation reconciliation protocol first. Receipt tables are not directly readable/writable by authenticated clients. Existing mutation RPCs remain available for older clients; this migration does not loosen table/RPC permissions.

SQLite schema 2 retains version-1 records, adds accepted-operation receipts and immutable base snapshots, and retains resolved conflict history after the queued operation is removed. Native writes use a serialized dedicated connection with foreign keys enabled before `BEGIN IMMEDIATE`; Expo's fresh exclusive-transaction connection does not inherit connection-local pragmas.

## Automated evidence

| Check | Result |
| --- | --- |
| `cd mobile; npm run typecheck` | Passed |
| `cd mobile; npm run lint` | Passed |
| `cd mobile; npm test` | 83 passed, including 9 new SQLite/worker tests |
| `cd backend/tests; npm test` | 50 passed against the final migration and owner-binding contract |
| `cd backend/tests; node --test offline-sync.test.mjs` | 3 passed: exact receipts, owner binding, protocol/payload rejection, profile retry, course/exam/completion, deleted-ID protection and direct receipt access denial |
| `cd mobile; npx expo export --platform all --output-dir test-results/offline-phase34` | Android Hermes, iOS Hermes and web exports passed; compiler required sandbox escalation |

`mobile/tests/offline-sync.test.ts` uses the production worker and SQL store with Node's SQLite driver. It checks disk-failure rollback, an actual database close/reopen with pending course and exam, dependency order, lost acknowledgement, immutable retries, unrelated rebasing, explicit conflict resolution, discarded-dependency recovery, protocol pause, stale-owner response rejection, delayed acknowledgement after deletion, worker coalescing/cancellation, and schema-2 migration retaining conflict history. These are portable integration tests, not Android/iOS device tests.

The backend suite uses PGlite against the complete SQL migration chain. It does not deploy or verify a hosted Supabase project. Expo export verifies bundling, not a native database runtime or installed binary.

## Remaining gates and rollout

1. Apply the additive migration to the intended staging backend before distributing the new client, then repeat receipt/RLS scenarios with real authentication. No hosted migration was applied in this task. If the function is absent, the client retains local work and shows that cloud sync is unavailable; it never falls back to unsafe direct replay.
2. Archive/restore, course deletion and the dedicated timetable-removal controls still use their existing **online impact preview and confirmation**. Normal class edits/exceptions use the queue, but this is not offline support for the separate removal flow. Phase 4's destructive-actions checklist stays open. Offline support needs coordinated academic/planner/grading/Focus projections, dependency cleanup, restore-overlap previews, and preserved/voided attendance semantics; do not route these controls through an ordinary upsert.
3. On Android and iOS development builds: download a Google workspace, enable airplane mode, create a period/course/task, edit a class/exam, force-stop, reopen, verify values, reconnect, and verify one matching result on a second device. Exercise auth expiry, token refresh, account switching and same-record conflicts. No emulator/device was available here; `adb` was unavailable and iOS runtime was unavailable on this Windows host.
4. Complete Phase 5's grading, Focus and profile cutovers. Personal planner reminder reconciliation is implemented with stable OS schedule identities and manual retry, but physical offline-delivery acceptance remains open. Then complete Phase 6's explicit unsynced-discard/sign-out cleanup, storage recovery and rollout controls. SQLite account cache cleanup and performance/native binary compatibility are not declared complete here.
5. Do not downgrade to a writer that ignores pending SQLite operations. Keep the database and queue intact if rollout is stopped. A device with pending writes must sync or undergo an explicit reviewed recovery before rollback.

Acceptance matrix: A01–A20 remains open for physical-device evidence. No entire phase exit gate is checked solely on unit/integration tests or bundle exports.
