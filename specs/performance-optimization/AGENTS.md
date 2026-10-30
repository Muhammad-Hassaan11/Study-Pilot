# AGENTS.md — Performance Optimization

Agent instructions for executing the StudyPilot performance optimization. Read this before touching any file in this effort. Read alongside `spec.md` (what & why), `plan.md` (approach), and `implementation.md` (task checklist).

## Mission

Make the app feel instant: tap a screen → cached data shows immediately (no spinner) while the network refreshes in the background; cut the ~2s API latency; make notifications responsive. The offline SQLite engine stays the source of truth — we **improve** it, we do **not** replace it with a new cache layer.

## Hard constraints

- **Expo SDK 57 / React Native 0.86.** APIs shift per SDK release. Before writing any code that touches an Expo/EAS/RN API (`expo-splash-screen`, `useFonts`, `expo-network`, `expo-notifications`, `expo-image`, Realtime), **read the versioned docs** at `https://docs.expo.dev/versions/v57.0.0/` (or `llms.txt` index). Never answer from training memory.
- **Gates before "done":** from `mobile/`, run `npx tsc --noEmit` and `npx expo lint`. Both must pass.
- **Install deps correctly:** use `npx expo install <pkg>` (SDK-compatible resolution), never bare `npm/yarn/pnpm add`.
- **Wave ordering:** finish and verify **Wave 1** (cache-first, startup, timer isolation, lists) before starting **Wave 2** (Realtime, push, incremental sync + pagination). Wave 2 carries the most regression risk.
- **Measure first:** capture a baseline on a **release build** before changing anything. No metric claim ("faster", "smoother") without a before/after number on the agreed device.
- **Use the existing instrument:** measure with `mobile/src/lib/perf/` (`EXPO_PUBLIC_PERF_LOG=1`) and keep its labels stable (`boot:*`, `screen:*`, `api:*`, `rpc:*`, `frames:*`). When a phase moves or renames code, move the `perf` call with it rather than dropping it. Never ship a store build with the flag on, and never log payloads, tokens or user content — only durations, statuses and sizes.

## Correctness guardrails (do not regress these)

1. **Stale-response protection** — an older network response must never overwrite a newer local edit or a new account's state. Reuse the existing revision-guard / epoch-ticket pattern (`study/provider.tsx` `loadSequence`, `foundation/provider.tsx` epoch tickets) on every provider refresh.
2. **Account-safe caching** — every cache key is user-specific; on account switch the previous user's data must never flash, not even for a frame.
3. **Idempotent retries** — writes use stable client-generated IDs (`randomUUID()` already in the engine); retries (backoff + jitter) must never create duplicates.
4. **No partial saves** — truncated/incomplete LLM output (e.g. a cut-off timetable) becomes a clear error, never a silently saved partial record. Deletions must sync (tombstones), never leave orphans in the local cache.
5. **Lazy ≠ paused sync** — deferring a feature's *read* fetch is fine; the sync lifecycle (`OfflineSyncLifecycle`) stays eager so queued writes sync whenever active + online.
6. **Security preserved** — do not drop verified identity or the `mobile_google_access` access check when collapsing backend round-trips. `getClaims()` only replaces `getUser()` where the project uses asymmetric JWT keys AND fresh server-side user data isn't required.

## Workflow per task

1. Read the target file(s) and confirm the current behavior (especially anything you're about to remove — e.g. `jpeg.decode`'s real purpose).
2. Make the smallest change that satisfies the task.
3. Run `tsc --noEmit` + `expo lint`.
4. Run the task's acceptance check from `implementation.md`.
5. For any list/memoization change, re-run the relevant correctness failure test (timetable date changes, account switch, etc.).

## Verify-before-remove checklist

Before deleting or replacing existing logic, confirm what it guards:
- `jpeg.decode` (timetable-import) — pixel reuse vs. validation? Replace with size/dimension limits + corrupt-image rejection, don't just drop it.
- Any `setInterval` / polling — don't remove the sync it drives; isolate or gate it instead.
- Context timer — isolate into its own context/component; don't just wrap the value in `useMemo` (that won't stop per-tick re-renders).
