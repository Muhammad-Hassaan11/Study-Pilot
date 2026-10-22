# Personal offline work — 2026-10-14

This supplements the earlier Phase 3–4 report. No whole phase is declared release-complete.

Implemented:

- Profile saves and appearance changes use owner-scoped SQLite transactions/outbox. Online verification cannot overwrite a pending profile projection. Offline access checks the cached identity before attempting network authentication.
- Native Focus imports the existing journal once before any sync pull, retaining original operation/session IDs, order and earned credit. The old AsyncStorage writer runs only on the existing web/device paths. Invalid imports roll back and retain the source. Focus uses per-session concurrency checks plus a monotonic server snapshot revision. Legacy RPC retry behavior remains compatible.
- Archive/restore previews use downloaded academic/planner/grading/Focus snapshots. Confirmation stores reviewed revisions, waits for earlier dependent operations, and validates restore overlaps. The backend rechecks all reviewed revisions and uses the existing control preview/commit validators. An outdated confirmation requires a fresh preview, never automatic reapplication. **Course deletion and dedicated timetable removal still require an online preview; they are not implemented offline.**
- Explicit sign-out offers sync, review, cancel and a separate discard confirmation. Owner invalidation and a serialized pending-work check prevent an in-flight save from being silently discarded. Owner cache removal cascades through SQLite. Persistent cleanup state prevents another login after failed/interrupted cleanup. Reminder cancellation joins the Focus scheduler queue.
- Sync status shows the last acknowledged upload timestamp. `EXPO_PUBLIC_OFFLINE_SYNC_ENABLED=false` pauses outbound sync while retaining SQLite reads, local saves and the outbox. This is a build-time flag; do not downgrade to an old writer or clear storage to roll back. Native flag/rollback acceptance is still pending.

Evidence:

- Mobile production-store tests: profile refresh/lost acknowledgement, Focus migration/reopen/credit, invalid import rollback, guarded sign-out, owner-isolated cascade, archive dependencies/current-preview checks.
- Backend full migration-chain suite: **52 passed**, including the new Focus revision/exact-retry and archive/restore tests.
- Typecheck and lint passed after provider/control integration.
- Full mobile suite: **95 passed**. Android Hermes, iOS Hermes and web export passed to `mobile/test-results/offline-personal`; Hermes required sandbox escalation.
- User has an Android phone running Expo Go. Metro started at `exp://192.168.100.103:8081`; `/status` returned `packager-status:running`. This LAN address may change. No physical-device result has yet been reported.

Still required: hosted migration deployment and authenticated smoke tests; offline course deletion/timetable-removal semantics; storage export/recovery and diagnostic/performance acceptance; Android/iOS cold-start, notification delivery, account switch and interruption scenarios. Expo bundle exports do not establish physical-device acceptance. The additive migration has not been deployed by this work.
