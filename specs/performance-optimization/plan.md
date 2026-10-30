# Plan — Performance Optimization

Technical approach for the goals in `spec.md`. Execution tasks are in `implementation.md`; guardrails in `AGENTS.md`.

## Sequencing

```
Phase 1  Measure (baseline)        ── always first
─────────────────────────────────────────────────────
WAVE 1   Phase 2  Instant screen
         Phase 3  Smooth interactions
─────────────────────────────────────────────────────  ← verify Wave 1 before Wave 2
WAVE 2   Phase 4  Backend speed     (4.1–4.3 moderate; 4.4 incremental sync = big)
         Phase 5  Notifications & AI (5.1 Realtime/push = big; 5.2 AI moderate)
```

## Phase 1 — Measure first

Baseline on a **release build** (dev builds mislead): cold-start → first paint (online & offline); tap → data-visible per key screen; API round-trip per edge function; scroll jank on timetable (Week) and chat. Record numbers. EAS Observe (paid) optional for real cold/warm-launch + TTI.

**Instrument:** `mobile/src/lib/perf/` — `metrics.ts` (platform-free recorder, summaries, frame-drop math; unit-tested in `mobile/tests/perf.test.ts`) and `index.ts` (RN hooks: `markBoot`, `useScreenReady`, `useScrollFrames`, `usePerfReport`, `perf.time`). Gated by `EXPO_PUBLIC_PERF_LOG=1`, inlined at bundle time so it works in release builds and is a no-op otherwise. Every later phase re-measures with the **same labels** so before/after compare directly.

---

## WAVE 1

### Phase 2 — Instant screen experience

**2.1 Parallelize boot gates** — `mobile/src/app/_layout.tsx`: start `openOfflineDatabase()` eagerly at module scope so SQLite opens in parallel with `useFonts` (today the effect at line 35 runs only post-mount). Collapse the two spinner phases into one; keep the DB-error recovery screen.

**2.2 Consistent cache-first rendering** — `mobile/src/features/*/provider.tsx`: standardize on the `courses/provider.tsx:30-50` pattern (publish cached SQLite data on mount, refresh in background). Apply to providers that currently await the network before first publish. Confirm `AppRoutes` (`_layout.tsx:53`) paints from the cached account (`loadOfflineOwner` fast path at `foundation/provider.tsx:111`); online verification runs in background.

**2.3 Lazy feature providers (sync stays eager)** — don't fetch all ~10 features at boot (`_layout.tsx:47`). Prioritize overview's data; defer other providers' initial *read* fetch to route entry. `OfflineSyncLifecycle` stays mounted/eager so queued writes keep syncing when active + online.

**2.4 Request deduplication** — collapse simultaneous mount/foreground/poll refreshes into a single in-flight promise; min-interval staleness guard skips a foreground within N seconds of a fresh fetch. Apply at `courses:56`, `rooms:69`, `study:124`, `collaboration:88`, notifications.

**2.5 Optimistic updates + stale-response protection** — extend the study engine's optimistic-op + rebase-on-`40001` discipline to notes/journal/wellness writes; reuse revision-guard / epoch tickets on every refresh so an old response can't clobber a newer edit.

**2.6 Account-safe caching** — all cache keys user-specific; account switch clears/ignores the prior owner's slices immediately.

### Phase 3 — Smooth interactions

**3.1 Isolate timer state** — move the per-second/focus clock out of `study/provider.tsx`'s main context into its own context/leaf component. **Then** memoize each provider's `value={{...}}` (`study:177`, `foundation:320`, `rooms:74`, `courses`, `wellness:180`) and `studySummary`/session sorts. (Memoization without timer isolation is pointless.)

**3.2 List hotspots** —
- Timetable (`timetable.tsx`): `Map<courseId,course>` once (`useMemo`) replacing 4× `find` per card (202/209/220/232) + 2× in `Timeline` (350-388). `useMemo` `occurrences()` (line 60) with deps = **classes + selected week + timezone + midnight-rollover signal** (confirm actual deps first; wrong deps → stale timetable).
- Chat (`room-chat.tsx`, `chat-message.tsx`): `React.memo(ChatMessage)`, `useCallback` renderItem, pre-group reactions into a `Map<messageId,...>` (vs `filter` per row at 166), memoize URL regex (`chat-message.tsx:12`). No delivery/ordering change.
- Migrate growable `.map()`-in-`ScrollView` to `ListScreen` (`components/ui.tsx:70`); leave capped lists.

**3.3 Image optimization** — correctly sized images for carousel/thumbnails; `expo-image` disk cache + lazy load; no full-res in list rows.

---

## WAVE 2

### Phase 4 — Backend speed

**4.1 Measured query/index review** — RPC bodies in `backend/supabase/migrations/`. Measure slow RPCs, then add indexes, select fewer/smaller fields, cap payloads. Measurement-first.

**4.2 Fewer round-trips (keep security)** — Planner (`mobile-ai-planner/index.ts`): fold identity+access+`begin` toward one RPC where safe, read body concurrently with auth, keep the `mobile_google_access` check. Auth: `getClaims()` only if the project uses **asymmetric** JWT keys (local JWKS verify); keep `getUser()` where fresh server data is needed. Timetable (`timetable-import/index.ts:41-46`): `Promise.all(auth, body)`; on `jpeg.decode` (26) confirm purpose first, replace with size/dimension limits + corrupt-image rejection before skipping decode.

**4.3 Smaller payloads & caching** — `capabilities` (`mobile-ai-planner/index.ts:36`) → `Cache-Control` (static for all users). Private room files: **not** blanket immutable — use versioned URLs, short private lifetime, clear local cache on logout/membership loss. Lazy `import()` `pdf-lib`/`fflate` in the upload branch only (`mobile-room-file/index.ts:25`); drop the double `JSON.stringify` (`ai-engine.ts:125`).

**4.4 Pagination + incremental sync (big)** — chat/notes/journal/career: paginate + fetch-changes-since-cursor; **deletions sync** via tombstones so the local cache drops removed records.

**4.5 Retry policy** — exponential backoff + jitter; stable client IDs (`randomUUID()`) for idempotent write retries.

### Phase 5 — Notifications & AI

**5.1 Notifications (big) — three flows** — foreground: authorized Supabase **Realtime** subscriptions, reconnect fetches missed changes, private channels keep RLS/channel auth; background/closed: **push** (`expo-notifications` + push service, verify SDK 57 setup); scheduled reminders: **local** notifications. Polling is only a fallback.

**5.2 AI (supported streaming only)** — chat replies: `stream: true`. Timetable extraction: **non-streaming** (Groq Structured Outputs doesn't support streaming); never save partial JSON. Token limits: measure small/medium/large samples, size for the largest realistic case, truncation → clear error.

---

## Key decisions (corrected)

- Improve the existing SQLite cache; **no** React Query (deferred).
- Isolate the timer **before** memoizing contexts.
- Timetable `occurrences` memo deps include week/timezone/midnight.
- Keep full image validation (or equivalent guards) — don't blindly swap `jpeg.decode` for a header sniff.
- `getClaims()` only on asymmetric-key projects; keep identity/access checks.
- Private-file caching: versioned URLs + logout cleanup, not blanket immutable.
- Timetable extraction stays non-streaming; chat streams.
- Lazy reads, eager sync.
