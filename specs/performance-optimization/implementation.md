# Implementation — Performance Optimization

Concrete task checklist. Each task: the change, the file(s), and its acceptance check. Work top-to-bottom; do not start Wave 2 until Wave 1 tasks pass. See `AGENTS.md` for guardrails, `plan.md` for rationale.

Line numbers are from the snapshot at planning time — re-confirm by reading the file before editing.

---

## Phase 1 — Measure (do before any change)

- [x] **1.0** Measurement module `mobile/src/lib/perf/` — `metrics.ts` (pure recorder, median/p95 summary, frame-drop math) + `index.ts` (RN hooks). Gated by `EXPO_PUBLIC_PERF_LOG=1` (bundle-time inlined → works in release, no-op when unset). Unit tests: `mobile/tests/perf.test.ts` (8 passing).
- [x] **1.1** Boot timing in `_layout.tsx`, one mark per sequential gate: `boot:fonts` → `boot:database` → `boot:account` (detail `cached` / `online` / `signed-out` / `error`) → `boot:first-screen` (first frame of the real Stack). Measured from JS start (the `perf` import is first in the root layout); native launch before JS is **not** included — use `adb shell am start -W` (Android) or Xcode launch metrics for that.
- [x] **1.2** Screen timing via `useScreenReady(name, ready)` — screen render start → first frame with data: `screen:overview` (`planner.ready`), `screen:timetable` (planner + courses ready, measured outside `PlannerGate` so gate spinner time counts), `screen:courses` (outside `CoursesGate`), `screen:chat` (`!loading`). Detail `instant` = data already there on first render (the Phase 2 goal); `waited` = a spinner was shown.
- [x] **1.3** Network timing via `perf.time`: `api:mobile-ai-planner:<action>` (covers turn, transcribe, cv-rewrite, …), `api:mobile-ai-planner:media`, `api:timetable-import` (with upload KB), `api:mobile-room-file:<action>`, plus `rpc:collaboration:<action>` and `rpc:collaboration:network-check` (chat's 1.5 s poll path — baseline for 2.4 dedup). Logs duration + status only; no payloads or tokens.
- [x] **1.4** Scroll jank via `useScrollFrames`: `frames:timetable` (`Screen scrollPerf`) and `frames:chat` (chat FlatList) — % dropped JS-thread frames per gesture, longest frame, duration. Frame budget auto-detects 60/90/120 Hz. UI-thread drops are not visible to JS — pair with the RN Perf Monitor overlay.
- [ ] **1.5** Record all numbers in `spec.md`'s acceptance table (Baseline column), release build, agreed device. **Needs a device run — see how-to below.**
  - **Accept:** a filled baseline table exists; timing logs are behind a flag (not shipped on by default). ✅ flag part done.

### Phase 1 how-to: recording the baseline

1. In `mobile/.env.local` set `EXPO_PUBLIC_PERF_LOG=1`.
2. Build a **release** app on the agreed device: `npx expo run:android --variant release` / `npx expo run:ios --configuration Release` (or an EAS `preview` profile with the env var set).
3. Read logs: Android `adb logcat -s ReactNativeJS | findstr /L "[perf]"`; iOS Console.app filtered on `[perf]`.
4. Scenarios, each **5×** for a usable median:
   - Cold start online (force-quit → launch), cold start offline (airplane mode).
   - Open overview, timetable (Week mode), courses, a room chat — from a warm app.
   - Planner turn, voice transcription, timetable scan (small / medium / large photo), room-file download.
   - Scroll timetable Week + chat for ~3 s each while the clock / 1.5 s poll is running.
5. Background the app → a `[perf] summary` block prints median / p95 / max per label. Copy medians (and p95 for API) into `spec.md`.
6. Android native launch: `adb shell am start -W <package>/.MainActivity` → `TotalTime`.
7. Re-renders per tick: React DevTools Profiler on a dev build (not instrumented).
8. Remove `EXPO_PUBLIC_PERF_LOG` (or set empty) before any store build.

---

## WAVE 1

### Phase 2 — Instant screen

> ⚠️ Phase 2 was started before the Phase 1 baseline (1.5) was recorded (no Android SDK / adb on the dev machine). To get "before" numbers, measure a build of the pre-Phase-2 code.

- [x] **2.1** `_layout.tsx`: `openOfflineDatabase()` now starts at module load, running in parallel with `useFonts` (the call is memoized and clears on failure, so the effect reuses or retries it). The native splash stays up until fonts **and** DB settle, so there's one continuous splash instead of splash → spinner → spinner. The DB-error screen is unchanged.
  - **Accept:** `boot:database` ≈ `boot:fonts` (overlapping, not sequential); DB-error screen still shows on forced failure. *(device check pending)*
- [x] **2.2** Audit result: **providers were already cache-first.** `courses`/`planner`/`grading` read the SQLite cache, then refresh; `study` loads local first; `notes`/`journal` (encrypted local) and `career` (AsyncStorage) mark ready from local data, then sync; `rooms` publishes its cached list. **Correction (device run 2026-10-31):** `foundation` uses the cached owner **only when offline** (`loadOfflineOwner` returns early at `provider.tsx:70` when online). Online cold starts run `getUser` → `mobile_google_access` → profile select before the first screen: `boot:account` ≈ 0.95–1.2 s on the Tecno Camon 17. This is the one remaining network wait before first paint; fix proposed as 2.7. The data providers themselves don't wait on the network, except on the first-ever download. The outlier was **chat**:
  - Messages render as soon as they arrive; reactions load **after** (the first load used to wait on messages → reactions sequentially).
  - In-memory, per-room recent-message cache in `collaboration-provider.tsx` (`recentMessages` / `rememberMessages`) seeds `room-chat.tsx`, so a reopened chat paints instantly; the poll then reconciles via `message-states`. **Never written to disk.** It has the same lifecycle as drafts: cleared on account switch, app background (matching the existing `setItems([])` privacy behavior), lost access (`42501`/`28000`/`PGRST301`), and a room leaving the list.
  - **Accept:** `screen:chat` reports `instant` on re-open within a session; first open is one round-trip shorter. Overview/timetable/courses should already report `instant` after first launch. *(device check pending)*
- [x] **2.3** Notes, journal and career each downloaded their **entire table** at boot, on every foreground and on every network change, even if their screens were never opened (no overview or always-mounted component uses them). Now `useNotes()` / `useJournal()` / `useCareer()` mark the feature `wanted` when a screen mounts. Until then, `sync()` **still pushes pending writes** (guardrail 5) but skips the full download, and returns immediately when nothing is pending (journal also skips its network-state check). Once a screen activates the feature, behavior is exactly as before for the rest of the session. A push-only run in progress when activation happens reruns at once with the download. Providers stay mounted, and `OfflineSyncLifecycle` is unchanged.
  - **Also fixed:** career had no `loaded` guard, so a sync that started before its AsyncStorage read finished could merge into the empty initial store and persist it, overwriting saved applications. It now waits for the local load, like notes and journal.
  - **Not changed, follow-up (needs a measured, careful change):** the sync worker's run (`sync-model.ts:119`) already pulls **all** synced domains (`academics/planner/grading/profile/study`) after pushing, on boot, foreground and reconnect, while the courses/planner/grading/study providers pull the same domains again via `refreshOfflineDomain`. That's ~2 pulls per synced domain per activation. The 2.4 gate dedups provider↔provider, not worker↔provider. A fix touches sync reconcile ordering (merging a snapshot older than an acknowledged push), so it should be measured with `rpc:pull:*` first and done as its own change.
  - **Accept:** failure test #7 (lazy screen never opened → queued writes still sync); on a cold start without opening notes/journal/career, no `mobile_course_notes` / `mobile_journal_entries` / `mobile_career_applications` downloads. *(device check pending)*
- [x] **2.4** Done **centrally in the offline engine** instead of per provider: `refreshOfflineDomain` (`lib/offline/sync-runtime.native.ts`), which courses/planner/grading/study all call, now goes through `createPullGate` (`lib/offline/pull-gate.ts`, tests in `tests/pull-gate.test.ts`). Concurrent callers for the same `owner:domain` share one network pull, and a pull that succeeded < 15 s ago is not repeated. Every caller still reads the **current** SQLite projection afterwards, so a skipped pull can never hide a newer local edit (guardrail 1). Failed pulls aren't remembered and retry next time; keys include the owner, so accounts never share a pull. Real pulls are timed as `rpc:pull:<domain>`.
  - Already guarded, unchanged: `requestSync` (coalesces via `starting`/`rerun`), rooms (`refreshing`), study (`syncing`), notes/journal/career (`syncing`), notifications and collaboration lists (`busy`), chat poll (`polling`). Collaboration lists clear on background, so their foreground reload is intentional (no staleness skip).
  - **Accept:** cold start or app foreground logs **at most one** `rpc:pull:<domain>` per domain within 15 s. *(device check pending)*
- [x] **2.5** Audit result: on mobile **no save waits on the network**. courses/planner/grading/study write to SQLite (`saveOfflineChange`/`saveOfflineStudy`); notes/journal/wellness write encrypted local storage through a serial queue; career writes AsyncStorage; all sync in the background. The UI updates after the local write (milliseconds). That's deliberately kept over true pre-write optimism, which could show unsaved data. Stale-response protection is already in place everywhere: sequence tickets, `alive` refs, serial write queues, and pending/conflict ids protected from remote merges (notes `protectedIds`, `mergeJournal`, career `pendingIds`).
  - **Gap found and fixed (failure test #2, repeated Save taps):** `course-note.tsx` (new note) and `career-editor.tsx` (new application) guarded only with `busy` *state* and got a fresh `randomUUID()` per call, so two taps before a re-render created **two records**. Now there's one stable id per editor plus a synchronous ref guard, and course-note advances `openedRevision` after a save so a retry isn't flagged as a conflict with itself. This matches the existing `journal-entry.tsx` pattern.
  - **Wellness (untracked WIP):** `features/wellness/feeling-screen.tsx` had the same double-tap race. A `saving` ref guard was added in the working tree, **uncommitted**, to ship with the wellness work.
  - **Accept:** failure tests #1, #2, #4. *(device check pending)*
- [x] **2.6** Audit result, **no gaps**: all 12 data providers remount on `key={account?.id}`; foundation clears the profile on identity change and drops stale loads with epoch tickets; the theme derives from `profile`; every storage key includes the owner (courses/planner/grading/study SQLite rows, notes/journal/wellness/career/rooms keys); encryption keys are cached per owner (`private-storage.ts`); the pull gate (2.4) keys on `owner:domain` and re-checks `active()`; the chat cache (2.2) lives inside an account-keyed provider. No code change.
  - **Accept:** failure test #4 (no flash of previous user's data). *(device check pending)*

- [x] **2.8** Device run found the JS thread blocked for 5–15 s (overview 15.2 s after cold start; a 5 ms check took 7 s). Cause: `resolveLocal` built new `Intl.DateTimeFormat` objects per call (`validTimezone`) and ran ~15 `formatToParts` calls per class time; both are slow on Hermes/Android. Timezone validity, `localParts` and `localCandidates` are now cached (pure per zone, bounded, callers get copies). Overview 15.2 s → 1.1 s; `rpc:pull:study` 14.9 s → 0.2 s. Commit `2ea0164`.
- [x] **2.7** (approved 2026-10-31) Online cold start shows the profile last verified **on this device for this same owner** (`localOwnerKey === session id`) while `getUser` + `mobile_google_access` + profile load run. Every check still runs, and any failure takes the same path as before (error or sign-out screen). The preview runs only when nothing is on screen yet (`!previous.account`), never on a token refresh or account switch, and doesn't rewrite the cache. Tecno Camon 17: `boot:account` ~1,000 ms (online) → 239–277 ms (cached); `boot:first-screen` 1,024–1,269 → 406–484 ms. `screen:overview` is still ~1.2 s after first paint, waiting on `planner.ready`. Writes use separate connections, so the cached read isn't queued behind them. The likely cause is JS-thread work while ~14 providers mount; profile it with a Hermes profile before changing anything.

### Phase 3 — Smooth interactions

- [x] **3.1** The study clock ticks every second on `/focus` and lived in the study context, so every `useStudy()` consumer (overview `StudyNotice` still mounted under focus, `StreakCard`, `CourseControls` per course) re-rendered each second, and the provider recomputed `studySummary` + re-sorted history each tick. Now `now` has its own context (`useStudyNow()`, read only by `focus.tsx`'s countdown); `summary` is memoized on `today` (it reads `now` only via the local date, `model.ts:57`, so results are identical); `latest` is memoized on the sessions; actions have stable identities (latest-ref); the value is memoized. The provider still ticks for its own auto-complete effect.
  - **Not done, on purpose:** blanket memoization of the other providers' values. With the study clock isolated, nothing in context ticks (the planner clock is per-screen, minute-precision and already pauses on hidden routes and in background). Remaining provider re-renders come from real state changes, which would change a memoized value anyway. Measure with React DevTools before adding it.
  - **Accept:** on `/focus`, only the focus screen re-renders each second (React DevTools "highlight updates"). *(device check pending)*
- [x] **3.2a** Timetable: the occurrence expansion is memoized and **grouped by date once** (it was re-run on every render, then filtered with a `localParts` per occurrence per day: 7×n in Week mode). Deps `data, courses, includeArchived, courseFilter, week, zone`; `week` follows `selected` → `today` → the minute clock, so a week change, timezone change or midnight still recomputes. Courses are looked up via a `Map` (was 4 `find`s per card + 3 per Timeline block). `days` is memoized on `week` (also needed for the React-compiler memoization check).
  - **Accept:** failure test #5 (week/timezone/midnight all update the view). *(device check pending)*
- [x] **3.2b** Chat: `mergeMessages` let incoming objects win, so every 1.5 s poll replaced every message object even when nothing changed. New `reuseUnchanged` (`collaboration.ts`, tested) keeps unchanged objects and returns the **previous array** when nothing changed, so a quiet chat skips the update entirely. Reactions keep their previous array when equal and are grouped per message once. `ChatMessage` is `React.memo` with item-aware callbacks (one stable function for all rows), a memoized `renderItem`, and URL parsing memoized on the body. Rows now re-render only on real changes, or at most once per 30 s when the room or resources polls return.
  - **Accept:** `frames:chat` shows no drops during the 1.5 s tick; messages still deliver/order correctly. *(device check pending)*
- [ ] **3.2c** Migrate growable `.map()`-in-`ScrollView` lists to `ListScreen` (`components/ui.tsx:70`); leave capped lists.
  - **Accept:** long list scrolls smoothly; virtualization active.
- [ ] **3.3** Image optimization: sized images, `expo-image` disk cache + lazy load for carousel/thumbnails.
  - **Accept:** list rows don't load full-res; scroll memory stable.

**→ Verify all Wave 1 acceptance + failure tests before Wave 2.**

> 2026-10-31: the user judged Wave 1 good on the device and started Wave 2 **without running the 7 failure tests**. They are still open and must pass before a store release. 3.2c and 3.3 are also still open.

---

## WAVE 2

### Phase 4 — Backend

- [ ] **4.1** Measure slow RPCs (`backend/supabase/migrations/`); add indexes, trim selected fields, cap payloads. Measurement-first.
  - **Accept:** targeted RPC latency down, measured.
- [ ] **4.2a** Planner (`mobile-ai-planner/index.ts`): read body concurrently with auth; fold identity+access+`begin` toward one RPC where safe; keep `mobile_google_access`.
  - **Done (not deployed):** `getUser`, `mobile_google_access` and the body read now run in parallel. Both checks must still pass, and auth errors are still reported before body errors. Device baseline: `api:mobile-ai-planner:capabilities` 1,621 ms, called twice in one second. The client now caches capabilities per account for 5 minutes (`aiCapabilities`, `features/ai/client.ts`), shares an in-flight request, and doesn't cache failures. Folding `begin` into one RPC is still open.
  - Backend unit tests don't load the Deno entry point; verify after `supabase functions deploy mobile-ai-planner`.
  - **Deployed 2026-10-31.** A smoke test without a user token still returns 401. Device: `capabilities` 1,466–1,621 → 736–1,185 ms; reopening the AI screen makes no call (cached). `turn` 2,676–3,643 ms, mostly the Groq call. Turn uses Structured Outputs, so it can't stream (same as 5.2b).
- [x] **4.2b** JWKS shows ES256 (asymmetric), so `getClaims()` is possible. **Decision: keep `getUser()`** so signed-out or revoked sessions are rejected immediately instead of working until the token expires. It now runs in parallel with the access check, so the cost is small.
  - **Accept:** fewer round-trips (network trace); access check still enforced (denied user rejected).
- [ ] **4.2c** Timetable (`timetable-import/index.ts:41-46`): `Promise.all(auth, body)`. Confirm `jpeg.decode` (26) purpose; if removing, add file-size + dimension limits + corrupt-image rejection.
  - **Accept:** corrupt/oversized image → clear rejection, never reaches LLM.
- [ ] **4.3** `capabilities` → `Cache-Control`; private files → versioned URLs + short private cache + logout/membership-loss cache clear; lazy `import()` `pdf-lib`/`fflate` (`mobile-room-file/index.ts:25`); drop double `JSON.stringify` (`ai-engine.ts:125`).
  - **Accept:** headers correct; revoked-membership user can't read cached file; download path doesn't load pdf-lib.
- [ ] **4.4** Pagination + incremental sync (chat/notes/journal/career) with cursors; deletions via tombstones.
  - **Accept:** large history loads in pages; a deleted record disappears locally after sync.
- [ ] **4.5** Retry: exponential backoff + jitter; stable client IDs for write idempotency.
  - **Accept:** failure test #2 (repeated Save taps → one record).

### Phase 5 — Notifications & AI

- [x] **5.1a (room chat)** Migration `202610310001_mobile_room_signals.sql`, applied to production 2026-10-31. Triggers on rooms, members, messages, reactions, resources, reminders and tasks send a **content-free** `changed` broadcast to the private topic `mobile-room:<id>`. The `realtime.messages` select policy calls `mobile_room_signal_allowed`: verified Google user (OF3-A02), current member, room not deleted. There's no insert policy, so clients can't broadcast. A failed send logs a warning and never blocks the write. Test: `backend/tests/room-signals.test.mjs`.
  - Client `lib/realtime/room-signals.ts`: one shared channel per room, ref-counted (`supabase.channel()` returns the existing channel for a topic). It calls `realtime.setAuth()` before joining; without it, the first private join was rejected as anonymous (`CHANNEL_ERROR` after 6.8 s). Chat fetches on every signal and on every (re)join, which backfills after a reconnect. While joined, polling is a 15 s safety net, and it returns to 1.5 s if the channel drops. Signals are ignored in the background.
  - Device (Tecno Camon 17): join 0.22–1.76 s; message sent → signal received 63 ms; chat fetches dropped from one per 1.5 s to one per 15 s while idle.
  - Realtime caches authorization per connection, so a removed member can still receive "changed" signals until their token refreshes. They never get content, because every fetch re-checks membership.
  - "Allow public access" turned off in the Dashboard (2026-10-31); private joins still succeed.
  - `useRoomSignals` extends the same channels to the rooms list (rooms, members, tasks), `useRoomCollection` (its own kind, plus refetch on rejoin) and notifications (reminders, tasks, members → alerts refresh). 30 s polling stays as the safety net. Device: reminder saved → signal 46 ms → reminders and alerts refreshed about 0.5 s after the save. One save writes several rows, so signals of the same kind within 150 ms are delivered once.
  - Due-time alerts are still found by the 30 s alerts poll while the app is open: a reminder becoming due is a time event, not a write, so no trigger fires. Delivering them on time, or with the app closed, needs 5.1b push or scheduled local notifications. Room reminders currently say "No private OS scheduling".
- [ ] **5.1a (rest)** Foreground: authorized Supabase Realtime subscriptions; reconnect fetches missed changes; private channels keep RLS/channel auth.
  - **Accept:** foreground update arrives quickly; unauthorized user can't subscribe to a private channel; reconnect backfills.
- [x] **5.1b (room messages)** Migration `202610310002_mobile_push.sql`, applied to production 2026-10-31 by the user: `mobile_push_tokens` (one row per device; registering moves it to the current account), `mobile_push_api` register/unregister (verified Google), and a trigger on new room messages that queues a pg_net POST to the Expo push API for other verified members of live rooms. Copy is generic ("New message in a project room"); data carries only the room id. Hidden messages and deleted rooms send nothing. Client `rooms/push-platform.ts`: Expo push token with the EAS projectId and a high-importance `room-messages` channel. It registers while device alerts are on and allowed, unregisters when they are turned off, and on sign-out (best effort, 3 s cap, before the session ends). Firebase: `google-services.json` committed (public identifiers); the FCM V1 service account key was uploaded to EAS credentials by the user and is not in the repo. Test: `backend/tests/push.test.mjs`.
  - Device (Tecno Camon 17): token registered, then a message from another account was posted as an FCM notification within seconds with the app in the background.
  - Open: tapping the push opens the app but not the room; group or collapse bursts; delete stale tokens after an Expo `DeviceNotRegistered` receipt.
- [ ] **5.1b** Background/closed: push notifications (`expo-notifications` + push service), verified against SDK 57 docs.
  - **Accept:** push received with app closed.
- [x] **5.1c (rooms)** Room reminders are now OS-scheduled local notifications (user decision 2026-10-31; replaces "No private OS scheduling"). Copy is generic, with no room or reminder title. `rooms/reminder-alerts.ts` mirrors the server alert rules (not cancelled or completed, assigned to everyone or this student, task not done or deleted) and keeps the 10 nearest. Scheduler: the shared `createReminderReconciler` with family `room`, rebuilt on room signals, foreground and settings changes. Scheduled alerts are claimed as presented so the in-app path does not notify twice. The scheduler skips while there is no account, the saved settings are not loaded, or the rooms list is not loaded. Sign-out and account switches cancel through the foundation cleanup.
  - Device findings (Tecno Camon 17, Android 12): alarms are inexact (+~2 min window). A reconcile right after the due time cancelled an alarm that had not fired yet; fixed for planner and rooms by keeping due-but-wanted alarms (10 min grace). HiOS "Griffin" blocked the alarm broadcast to the closed app (`Limit sendBroadcast … NOTIFICATION_EVENT`), so the user must allow background activity or auto-start for StudyPilot. That is an OEM limit, not an app bug. **Verified 2026-10-31 16:10:** with Settings → Battery → App launch → StudyPilot set to manual (Auto-launch, Secondary launch, Run in background ON), the reminder posted 9 s after its due time with the app in the background. Without those settings HiOS blocks it even when battery is set to "No restrictions".
- [ ] **5.1c** Scheduled reminders: local notifications.
  - **Accept:** planner reminder fires at scheduled time offline.
- [ ] **5.2a** Chat replies: `stream: true`.
  - **Accept:** first tokens visible quickly vs baseline.
- [ ] **5.2b** Timetable extraction stays non-streaming; measure token limit on small/medium/large; truncation → clear error.
  - **Accept:** failure test #6 (large timetable → complete JSON or clear error, never partial save).

---

## Done criteria

- All Phase tasks checked, each acceptance met.
- `npx tsc --noEmit` and `npx expo lint` pass from `mobile/`.
- `spec.md` acceptance table filled (before/after) with real device numbers.
- All 7 correctness/failure tests pass.
