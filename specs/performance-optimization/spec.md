# Specification — Performance Optimization

## Problem

StudyPilot (Expo/React Native mobile + Supabase edge-function backend, offline-first with a custom SQLite sync engine) feels slow:

- **API responses take ~2s.** The Groq LLM call is the latency floor, and edge functions do 2–4 sequential round-trips (auth → access → begin → LLM → finish) before responding.
- **Screens show spinners on open** instead of showing cached data immediately. The boot path has three sequential blocking gates (fonts → SQLite open → auth), and a cold-start auth path of up to 4 sequential Supabase round-trips.
- **Scrolling and interactions lag.** A per-second timer lives in the study data context, so every consumer re-renders each tick; the timetable does O(classes × courses) lookups per render; data-heavy screens use `ScrollView` + `.map()` instead of virtualized lists.

### Diagnosis corrections (important)

- The cache is **not absent** — a SQLite offline engine exists (`mobile/src/lib/offline/`) and `courses/provider.tsx` already does correct cache-first rendering. The real problem is this pattern is **not applied consistently** across feature providers. We improve the existing engine; we do not add a second cache layer.
- `useMemo` on provider values alone will **not** fix re-renders while a 1s timer shares the same context. The timer must be isolated first.

## Goals

In the user's words: **"app click karte hi foran load ho, data cache me save rahe, aur notifications bhi fast hon."**

1. **Instant screen experience** — tapping a screen shows cached data immediately, with no spinner; the network refresh happens in the background.
2. **Lower API latency** — cut the felt ~2s; chat replies stream; backend does fewer sequential round-trips with smaller payloads.
3. **Smooth interactions** — no jank while timers tick; lists scroll cleanly.
4. **Responsive notifications** — foreground live updates, background push, and scheduled local reminders, each via the right delivery mechanism.
5. **No correctness regressions** — offline saves, retries, account switches, and session expiry all remain safe (see failure tests).

## Non-goals (this pass)

- **React Query / full data-layer migration** — deferred. Risky atop the offline SQLite engine (two cache layers → data-correctness regressions). Revisit as a dedicated project after measuring Wave 1 gains.
- Study sync batching (one RPC for all queued ops) — deferred; touches sync correctness.
- `ai-engine.ts` O(n²) conflict scan optimization — noted for later.

## Scope & sequencing

Two waves. **Wave 1** (safe, smaller): cache-first rendering, startup parallelization, timer isolation, list optimization. **Wave 2** (larger, riskier): Supabase Realtime, push notifications, incremental sync + pagination. Wave 1 must be verified before Wave 2 begins.

## Acceptance criteria (numeric, before/after)

Measured on the **same agreed device, release build**, against a recorded baseline. Fill targets once the baseline exists.

| Metric | Measured by (`[perf]` label) | Baseline | Target |
|---|---|---|---|
| Cold start → first real-screen paint | `boot:fonts`, `boot:database`, `boot:account`, `boot:first-screen` (+ `adb shell am start -W` for native launch) | record | ≤ ~50% of baseline |
| Tap → cached data visible (overview, timetable, chat, courses) | `screen:overview` / `screen:timetable` / `screen:chat` / `screen:courses` — detail `instant` vs `waited` | record | data from cache, **no spinner** (`instant`); ≤ agreed ms |
| Planner / timetable API round-trip | `api:mobile-ai-planner:<action>`, `api:timetable-import`, `api:mobile-room-file:<action>`, `rpc:collaboration:<action>` | record (~2s) | round-trip down; chat first-token quick |
| Re-renders per clock tick (timetable/overview) | React DevTools Profiler (not instrumented) | record | sharply reduced after timer isolation |
| Scroll frame drops (timetable Week, chat during ticks) | `frames:timetable`, `frames:chat` (% dropped JS frames) + RN Perf Monitor for UI-thread FPS | record | none at agreed scroll speed |

### Device results — Tecno Camon 17 (CG6j, arm64), release build, 2026-10-31

No pre-Phase-2 baseline exists (Phase 2 shipped before a device was available). "Before" is the Wave 1 build **before** the timezone-cache fix (2.8). "After" includes it. n is small (1–3 runs), so medians are indicative only.

| Metric | Before 2.8 | After 2.8 |
|---|---|---|
| Native launch (`am start -W` TotalTime, cold) | 1,763 ms | 950–979 ms |
| `boot:database` / `boot:fonts` (parallel, 2.1) | 126 / 175 ms | 120 / 163 ms |
| `boot:account` (online, signed in) | 1,065–1,167 ms | 944–1,188 ms (see 2.7) |
| `boot:first-screen` | 1,147–1,273 ms | 1,024–1,269 ms |
| `screen:overview` after cold start | **15,171–15,363 ms** (waited) | **1,100–1,103 ms** (waited) |
| `screen:courses` | 4,972–5,581 ms (instant, JS blocked) | 69–434 ms (instant) |
| `screen:timetable` | 569 ms (instant) | 687 ms (instant) |
| `screen:chat` | 463 ms first open; 267 ms re-open (instant) | 622 ms first open |
| `rpc:collaboration:network-check` (5 ms local check) | up to 7,465 ms | median 12 ms, p95 282 ms |
| Server round-trips (`rpc:pull:*`, `rpc:collaboration:*`) | ~200 ms when JS not blocked | median 180–245 ms |
| `work:planner-reminders` | not instrumented | median 24 ms, max 43 ms |
| `frames:timetable` | — | median 0%, one gesture 34% (256 ms frame; likely the Week-mode render) |
| `frames:chat` | 18.8% (1 sample) | 0–11%, longest 16 ms |

Not yet measured: API timings for planner turn, transcription, timetable scan and room file; re-renders per tick (needs a dev build with React DevTools).

Measurement setup: `mobile/src/lib/perf/` (enabled only when `EXPO_PUBLIC_PERF_LOG=1`). See `implementation.md` → Phase 1 how-to.

## Correctness / failure tests (must all pass)

1. **Offline save → app restart → reconnect** — queued notes/tasks/workouts all sync, nothing lost or duplicated.
2. **Repeated Save taps** (double/triple, flaky network) — exactly one record, no duplicates.
3. **Expired session mid-use** — recovers (re-auth or clear error), no crash, no old-session data persisted as new.
4. **Account switch during an active request** — a late-completing request never writes the old user's data into the new account or flashes it.
5. **Timetable after memoization** — changing selected week, timezone, or crossing local midnight updates the view (not stale).
6. **Large timetable extraction** — complete validated JSON, or a clear truncation error; never a silent partial save.
7. **Lazy providers don't stall sync** — with a non-overview screen never opened, queued writes still sync while active + online.

## References

- [Groq Structured Outputs](https://console.groq.com/docs/structured-outputs) — streaming unsupported with Structured Outputs; keep timetable extraction non-streaming.
- [Supabase auth.getClaims](https://supabase.com/docs/reference/javascript/auth-getclaims) — local JWT verification only on asymmetric keys; falls back to `getUser()` on HS256.
