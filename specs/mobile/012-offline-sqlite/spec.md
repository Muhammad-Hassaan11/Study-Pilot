# Detailed specification: offline personal workspace

Updated: 2026-10-13. Required behavior; implementation evidence is tracked separately in the checklist.

## 1. Product contract

OFF-001: After successful initial sign-in and download, a student can reopen the native app without internet and read, create, edit, archive, complete, or delete supported personal records.

OFF-002: A successful save means the record and its pending cloud operation have committed durably on the device. No success message before that transaction commits. Closing or force-stopping the app must not lose a completed save.

OFF-003: Internet restoration triggers synchronization while the app is active. Foreground/resume and manual retry also trigger synchronization. Do not promise immediate synchronization while the OS has suspended or terminated the app.

OFF-004: Loading, not downloaded, genuinely empty, saved locally, waiting for authentication, syncing, conflict, and failed local storage are distinct states. Network failure must never replace cached records with empty data.

OFF-005: AI chat, voice transcription, AI generation/undo requiring the server, and project-room functionality remain online. Unavailable room widgets must not block personal Overview. Previously accepted AI-created personal records are ordinary offline records.

OFF-006: A device only has downloaded data. A fresh installation cannot show an existing cloud workspace before its first successful download. Records created locally before a domain finishes downloading must be merged as pending operations, never overwritten by the initial response.

### Confirmed delivery sequence

The user confirmed this order on 2026-10-13:

1. **Read cache first (Phase 2):** persist downloaded timetable, deadlines and exams in owner-scoped SQLite. Render these from the cache on offline launch. Exams continue to derive from the same planner records. Distinguish not-downloaded from empty data and verify reads before enabling queued writes.
2. **Offline write queue next (Phases 3–4):** after the required domain data is downloaded, commit each supported local edit and its pending operation atomically. Keep the queue across app restarts; synchronize on connectivity recovery while active, foreground/resume and manual retry.
3. **Device-generated UUIDs (Phases 3–4):** generate entity UUIDs locally when creating records and a separate operation UUID for each logical mutation. Persist both before reporting success. Retries reuse the exact operation UUID and payload; server receipts prevent duplicate application. A deliberately changed draft or resolved conflict is a new mutation with a new operation UUID, not a retry.
4. **Local notifications (Phase 5):** schedule supported personal reminders with the device OS from committed local records, without waiting for cloud acknowledgement. Once scheduled, delivery must not depend on internet, server push, or a running JavaScript timer. Reconcile edits, completion, deletion and timezone changes using stable reminder identities; avoid duplicate alerts when sync acknowledges an unchanged local record. Delivery remains subject to notification permission and OS scheduling restrictions.

Acceptance: download timetable/deadlines/exams, reopen in airplane mode, read cached values, save a supported edit, restart, reconnect and verify one accepted cloud mutation. Separately, schedule a future personal reminder, disconnect and background/close the app, then verify offline delivery on Android and iOS under supported OS conditions. Do not mark notification acceptance complete from a bundle export alone.

## 2. Verified source baseline

These historical observations describe the pre-implementation baseline, not current gaps or native runtime acceptance. See `phase-3-4-verification.md` and the checklist for subsequent changes:

| Existing item | Evidence | Gap |
| --- | --- | --- |
| Expo SDK 57, AsyncStorage, expo-network, notifications | `mobile/package.json` | `expo-sqlite` is not declared |
| Device academic storage | `src/features/courses/device-store.ts` | Not a unified Google-account offline database |
| Courses, planner, grading providers | Their respective `provider.tsx` files | Google account loads/saves depend on Supabase |
| Cached profile fallback | `src/features/foundation/provider.tsx` | Offline access checks session/cache expiry |
| Focus local state and operation queue | `src/features/study/provider.tsx` | AsyncStorage-specific queue; must be migrated without losing operations |
| Sign-out clears account AsyncStorage keys | `src/features/foundation/provider.tsx` | Needs pending-operation handling and SQLite cleanup |
| Exams derive from planner deadlines | `src/features/exams/model.ts`, `specs/web/011-exams/README.md` | Preserve the single exam record; do not introduce a duplicate exam table |

## 3. Feature behavior

| Area | Required offline behavior | Online boundary |
| --- | --- | --- |
| Courses/periods | Read, create, edit, archive/restore | Cloud synchronization |
| Timetable | Manage weekly slots and supported dated changes; retain overlap checks | Cloud synchronization |
| Tasks/deadlines | Read, create, edit, complete/reopen, supported deletion | Cloud synchronization |
| Exams | Datesheet and manual exam editing through planner | AI generation; download of new remote records |
| Exam preparation | Persist topics/tasks if implemented by 011 Phase 2 | This spec does not claim the preparation UI already exists |
| Attendance | Mark/clear/cancel supported sessions; local shortage calculations | Cloud synchronization |
| Grades/GPA | Enter marks, manage supported grading settings, calculate locally | Cloud synchronization |
| Focus | Start/pause/resume/end; persist elapsed state and history | Multi-device reconciliation |
| Profile/settings | Edit supported personal profile and appearance/timezone | Identity changes, account deletion, remote controls |
| Reminders | Schedule/update/cancel supported local notifications | Push delivery and room reminders |
| Overview | Calculate summaries from local records | Room widget retrieval |
| AI/project rooms | Explain connection requirement; retain safe existing drafts | All server actions; no offline shared-room write queue |

Only existing personal feature actions are promised; this plan does not add unrelated grading policies or unfinished exam features. Remote-only files/links require prior download; this phase does not add a general offline file library.

## 4. Architecture and proposed file ownership

UI -> feature provider -> local repository -> SQLite transaction -> UI notification.

The same transaction updates visible local state and inserts an outbox operation. A separate synchronization worker exchanges validated operations/snapshots with Supabase. The server remains authoritative for ownership and accepted cloud state; SQLite is the source used to render the native personal UI.

Suggested modules, subject to existing conventions:

- `src/lib/offline/database.native.ts`: open/close, pragmas, transactions, migration runner.
- `src/lib/offline/database.web.ts`: explicit compatible web implementation/boundary; no accidental native import.
- `src/lib/offline/schema.ts`: versioned schema and indexes.
- `src/lib/offline/repository.ts`: owner-scoped base/projected documents and domain validation.
- `src/lib/offline/outbox.ts`: durable enqueue, dependencies, retry state, acknowledgements.
- `src/lib/offline/sync.ts`: single worker per account, push/pull, conflict routing.
- `src/lib/offline/migrate-legacy.ts`: repeatable AsyncStorage import.
- `src/features/foundation/`: cached local workspace access and account lifecycle integration.
- Existing domain providers: local read/write integration; keep domain calculations in their existing models.
- `backend/supabase/migrations/`: additive mutation receipt/sync support when required by the contract audit.

Prefer domain documents initially to match existing Supabase document models and reducers. Do not combine this change with a wholesale backend normalization. SQLite can store validated JSON with owner/domain indexes. Normalize later only with measured need.

### Minimum local schema

| Table | Required fields and purpose |
| --- | --- |
| `schema_migrations` | Version, applied timestamp; transactional schema upgrade tracking |
| `workspaces` | Owner ID, cached validated profile, last verified timestamp, download state; no provider secrets |
| `domain_documents` | Composite owner/domain key, schema version, accepted server base JSON/revision, projected local JSON, last successful pull; explicit uninitialized state |
| `outbox` | Owner ID + operation UUID, domain, entity ID, operation kind, payload version/JSON, original base revision, local sequence, dependencies, state, attempts, next retry, last error |
| `sync_conflicts` | Owner + conflict ID, operation ID, base/local/remote values, reason, resolution state |
| `legacy_imports` | Owner/source/version key, import checkpoint; prevent duplicate imports |
| `notification_bindings` | Owner/entity/reminder identity, platform notification ID, schedule fingerprint; reconcile duplicate schedules |

Use owner-scoped uniqueness and indexes for pending operations. Persist deletion intent until server acknowledgement; represent accepted remote deletions in snapshots or explicit tombstones. A later pull must not resurrect a deleted item. Retention/compaction must not remove unacknowledged operations or unresolved conflicts.

Never store API provider keys in SQLite. Standard SQLite storage is not automatically encrypted. Preserve authentication storage separately; don't migrate tokens as domain records or claim encryption without implementing and verifying it.

## 5. Phase 1: package and database foundation

1. Recheck Expo major version, lockfile, `mobile/AGENTS.md`, and matching official documentation.
2. In `mobile`, install with Expo's version resolver: `npx expo install expo-sqlite` for the currently observed npm lockfile. If the project moves to Bun, follow its corresponding command convention. Commit compatible package and lockfile changes together.
3. Create a private `studypilot.db` using the supported SQLite API; configure foreign keys and WAL where supported. Serialize migrations before consumers read data.
4. Create version 1 tables/indexes. Parameterize user values. Wrap multi-step saves/migrations in supported transactions; avoid unrelated concurrent writes joining a transaction accidentally.
5. Add explicit initializing, ready, migration-failed, and disk-write-failed states. Do not delete a damaged database automatically or silently reset it to empty.
6. Keep platform boundaries explicit. Expo SDK 57 documents web SQLite as alpha with extra setup; full web offline parity is outside this native milestone.
7. Verify the installed development/release build includes the module. Rebuild native binaries where necessary; a JavaScript-only update cannot add a missing native module. No manually generated native folders just for this task.

Exit: database opens on Android and iOS, migrations rerun safely, saved fixture survives cold restart, rollback leaves no partial record/outbox pair, and the mobile web build retains its existing behavior.

## 6. Phase 2: local access and safe bootstrap

1. Separate local workspace identity from a currently valid cloud access token. A previously verified account can open its local workspace offline even after the access token expires.
2. Online sync still requires valid server authentication. Explicit sign-out or known account revocation must invalidate the local-access route; cached identity is never proof of server authorization.
3. Mount providers against an owner-scoped repository. Account changes cancel/ignore old network completions and release the previous worker before another owner's data renders.
4. Download and validate profile/academics/planner/grading/study separately with explicit per-domain completeness. Preserve cross-domain references; a dependent feature waits for required local data instead of inventing missing courses.
5. Import recognized legacy AsyncStorage records in a transaction with an import marker. Preserve IDs, revisions, owner, timestamps, Focus pending-operation IDs, and their order. Validate source format before importing.
6. Preserve existing Google/device-account linking and import review rules. Never attach legacy device records to whichever Google account happens to sign in. Resolve ownership through the existing explicit migration journey.
7. On interrupted import, retry without duplicates. Retain legacy source until a verified import and recovery policy permit cleanup; do not immediately erase the only original copy.
8. During cutover, stop the old writer before activating the new writer. Never run independent AsyncStorage and SQLite Focus queues for the same account.

Exit: cold-start airplane-mode access works for a previously initialized account; fresh offline install explains sign-in/download requirements; expired cloud token preserves local access and pauses cloud work; interrupted legacy migration is repeatable.

## 7. Phase 3: synchronization and server contract

### Local commit and transport

1. Generate new entity UUIDs and separate stable operation UUIDs on the device; validate the change with existing domain rules. Preserve the entity ID across later edits and the operation ID across retries of the same mutation.
2. In one local transaction, update projected state and append the operation with its base revision and dependencies. Publish UI changes after commit.
3. Run one sync worker per active owner. Trigger on foreground, verified connectivity changes, local commits, and manual retry. Treat connectivity signals as hints; requests may still fail.
4. Retain operation IDs and payloads across timeout/crash retries. Use exponential backoff with jitter and a cap; respect server retry hints. Avoid continuous polling while offline.
5. Push dependencies first (for example, a new course before its task). Pause dependent operations if their parent is rejected; independent domains can still make progress.
6. Acknowledge an operation only after a validated server acceptance response. Atomically update the accepted base, remove/mark its outbox entry, then recompute projected state by replaying remaining pending operations.
7. Pull authoritative domain snapshots and revisions initially; incremental cursors are optional later. Preserve outstanding local operations when applying any response, including delayed responses.

### Backend changes and compatibility

Audit `mutate_mobile_academics`, `mutate_mobile_planner_v2`, `mutate_mobile_grading`, `mutate_mobile_study`, and `save_student_profile`. Existing revision errors alone do not guarantee safe offline replay.

Required contract: server derives owner from authenticated identity; validates payload/version/domain rules; compares expected revision; commits mutation and operation receipt atomically. A receipt is unique by owner + operation ID, binds the payload, and returns a consistent acceptance result for a duplicate retry. Reusing an ID with different content is rejected.

Distinguish entity IDs from mutation IDs even if existing models have an ambiguous `id` field. Add an adapter or versioned wrapper without breaking old clients. A response must expose enough accepted revision/operation identity to reconcile reliably. Define supported receipt retention and a reconciliation policy for operations older than that window before launch.

Deploy compatible additive backend support before enabling the new client worker. If the server lacks the protocol, keep durable local edits pending with a clear upgrade/unavailable status; do not drop to unsafe replay. Preserve RLS and RPC ownership checks.

### Conflicts and failure classes

- Transient connection/server failure: retain and retry the same operation.
- Expired authentication: pause cloud sync; retain local access and pending work; resume only for the same authenticated owner.
- Validation/permission failure: retain the operation as rejected with actionable reason; do not retry indefinitely or silently erase the local intent.
- Stale revision: fetch the latest base. Automatically replay only when target fields/entities and domain invariants permit it. Unrelated document changes should not become unnecessary user conflicts.
- Same-field update or edit-versus-delete: preserve base/local/remote values and ask the user to choose in a conflict screen. Resolving creates a new operation ID against the fresh base; it never mutates an already submitted operation's payload.
- Focus conflicts: preserve the existing canonical session/credit rules. Record displaced local work and explain it; never award duplicate Focus credit or silently lose the conflict history.
- Do not use device timestamp last-write-wins as a universal conflict policy. Preserve attendance correction history and immutable grading-policy versions.

Exit: timeout-after-server-commit produces one mutation; crash before local acknowledgement recovers; two-device edits preserve unrelated changes and expose real conflicts; deletes do not reappear; cross-account responses are ignored.

## 8. Phase 4: courses and planner vertical slice

1. Replace native direct-cloud render/save paths in courses and planner providers with repository reads and atomic local commands. Reuse existing validation, stable IDs, revision adapters, and reducers.
2. Implement periods/courses and tasks first; verify offline create/edit/restart/reconnect on each before adding timetable/deadline actions.
3. Preserve archive filtering and dependent references. A course created offline can own a task created offline; cloud replay must honor that order.
4. Retain weekly recurrence rules, historical snapshots, supported cancellation/rescheduling, timezone behavior, overlap checks, and date-only semantics. Local recurrence generation must use stable occurrence IDs and remain bounded.
5. Exams remain planner deadlines with `type: Exam`; datesheet and AI-created exams read the same local projection. No duplicate exam schedule storage.
6. Local deletion stays visibly pending until accepted. If rejected, preserve intent and explain recovery instead of silently restoring a record without context.
7. AI online operations must reconcile with pending local planner edits. Synchronize required dependencies first or block that AI mutation with an actionable message; a server result must never overwrite pending local work.

Exit: create a course and task offline, edit a class/exam, force-stop, reopen, reconnect, and verify identical accepted data on a second device without duplicates.

## 9. Phase 5: remaining personal features

1. Attendance: use local dated classes and existing domain rules; retain future-mark restrictions, effective recurrence history, cancellation exclusions, correction history, and exact shortage calculations.
2. Grading/GPA: preserve raw marks, decimal precision, unknown-versus-zero, credits, policy versions, immutable historical rules, exclusions, and incompatible-scale handling. A server/local reducer version mismatch must pause incompatible operations with an explicit upgrade path.
3. Focus: migrate durable sessions and outbox; preserve pause/resume, clock-change recovery, single-session rules and existing multi-device credit policy. Restart derives elapsed time from persisted state rather than assuming timers ran in the background.
4. Settings: save profile display fields, appearance and study timezone locally; queue eligible account profile updates. Security controls/account deletion remain online actions with separate confirmation flows.
5. Notifications: schedule from committed local state using stable identities. Edits/deletion/completion and timezone changes reconcile pending notifications. Permission denial does not fail the underlying task save. Scheduling failure is visible and retryable without repeating the data mutation.
6. Overview: derive personal totals from local providers. Show room connectivity independently. Newly synced changes update summaries without a full app restart.
7. Exam preparation, if added by 011, must use the same repository/outbox contract; report its independent implementation status honestly.

Exit: all available personal features work through a cold-start airplane-mode session; calculations match existing fixtures; notifications and Focus survive the supported OS lifecycle cases on physical devices.

## 10. Phase 6: lifecycle, recovery and release

### User-facing state

Show concise status: "Saved on this device", "3 changes waiting to sync", "Syncing", "Sign in to sync", "Needs review", and "All changes synced". The last message requires no pending/rejected/conflicting operations and a successful reconciliation. Show last successful sync separately from last local save. Add accessible manual retry and conflict navigation.

### Sign-out and deletion

Before sign-out, inspect the durable queue. If unsynced/rejected/conflicting work exists, offer cancel, sync-then-sign-out when online, or explicit discard-and-sign-out with the number of affected changes. Do not clear it merely because token refresh failed.

On confirmed sign-out, stop workers, cancel owner reminders, invalidate local identity, clear owner database/cache data, and ensure another account cannot see it. A cleanup failure prevents account switching until resolved. Cloud account deletion requires online confirmation and cancels pending writes so they cannot recreate deleted data. Existing bulk reset controls must coordinate with local queues as well.

### Recovery and rollout

Detect disk-full, failed migration, damaged JSON/database, and unsupported newer schema. Offer retry and a documented recovery/export path when possible; never destructive auto-reset. Diagnostics must exclude record bodies, tokens, and sensitive profile content. Explain that local-only unsynced work is not a cloud backup and may be lost on uninstall/device loss.

Use a feature flag with documented safe rollback: disabling sync must preserve the local database and outbox. Do not roll back to a writer that ignores pending SQLite edits. Test database upgrades with populated records and old-client/backend coexistence. Monitor aggregate sync failures, pending age, conflicts and migration failures without collecting personal content.

## 11. Acceptance matrix

| ID | Scenario | Pass condition |
| --- | --- | --- |
| A01 | Initial online setup, airplane mode, cold restart | Downloaded personal workspace opens |
| A02 | New install with no connection | Honest sign-in/download state, no invented empty cloud workspace |
| A03 | Save offline then force-stop immediately | Committed record and queue both survive |
| A04 | Disk full during save | No success state; record and outbox roll back together |
| A05 | Network drops after server commits | Same operation retries without duplicates |
| A06 | Expired token while offline | Local access/editing continues; sync waits for authentication |
| A07 | Account A response arrives after switching to B | No A record rendered or written under B |
| A08 | Same-field edits on two devices | Both intents retained; conflict resolution required |
| A09 | Unrelated edits on two devices | Safe reconciliation preserves both changes |
| A10 | Delete offline then pull old/remote data | No silent resurrection; edit/delete conflict handled |
| A11 | New offline course and dependent task | Ordered replay; valid references and one copy each |
| A12 | Legacy import interrupted/repeated | Same IDs and queue preserved without duplicate imports |
| A13 | Focus running through restart/clock change | Existing recovery/credit rules hold |
| A14 | Reminder edited offline, permission denied | Task persists; reminder state honest; no duplicate schedules |
| A15 | Unsynced sign-out/reset | Explicit resolution/discard; no silent queue loss |
| A16 | AI or room opened offline | Clear connection state; personal navigation remains usable |
| A17 | AI changes planner while local edits pending | Dependencies synchronized or action blocked; no lost edit |
| A18 | Schema upgrade interrupted | Rollback/retry preserves previously committed data |
| A19 | Long offline backlog and repeated connectivity flaps | Bounded worker activity, ordered progress, no frozen UI |
| A20 | Unsupported backend protocol/client payload | Pending data retained; actionable compatibility state |

Automated coverage: migration/import idempotence, transaction failure injection, reducer parity, outbox retry/ack races, dependencies, conflicts, account isolation, notification deduplication. Native acceptance must use Android and iOS development/release builds; browser mocks alone are insufficient.

Proposed performance gate: on named representative devices with 100 courses, 5,000 planner/attendance records and 1,000 queued operations, usable cached personal screen within 2 seconds and p95 local save acknowledgement below 250 ms over 100 saves. Record dataset, build, device and measurements; adjust targets explicitly if measurement justifies it. Sync work must not block user interaction.

Required implementation checks: `npm run lint`, `npm run typecheck`, relevant `npm test` suites, backend contract tests, platform bundling/build checks, and the native acceptance matrix. Capture command results and device evidence in the checklist log. Passing static checks alone does not complete release.
