# 030 Quiet offline UI: tasks

These tasks implement [requirements.md](requirements.md). **Read the owner decision of 2026-12-12 at its top first: one small moving strip for the whole app, sync errors nowhere.**

**Ruling:** use `expo-network`, which is already installed, instead of adding `@react-native-community/netinfo`. Both give the same connectivity signal, and this avoids a new native dependency. (Recorded in the ledger as an owner-level ruling: it removes a dependency, it doesn't add one.)

## Global constraints (apply to every task)

**Project setup**
- The app is in `mobile/`: Expo SDK 57, Expo Router, React Compiler on.

**Code rules**
- Avoid `useMemo` with complex dependency arrays. Never call `Date.now()` during render.
- Use only theme tokens, and the primitives in `components/ui.tsx`.
- Every control has an accessible label and a touch target of at least 44 pt.

**Offline behaviour**
- Red is reserved for real problems (REQ-OFF-041).
- Network errors are never shown as red boxes.
- Every screen, the Overview included, shows only the one app-wide strip while offline. Sync errors appear on no screen except Settings → Sync status.
- Do not change any sync or data behaviour except how errors are displayed and the retry timing that REQ-OFF-043 asks for.

**Gates and git**
- `npx tsc --noEmit` is clean.
- `npx expo lint` shows only 2 known errors.
- `npm test` passes. The baseline is 369 tests.
- **Do NOT commit.**

## Task 1: Connectivity and error classification (REQ-OFF-001..003, 040, 042)

**Connectivity**
- NEW `mobile/src/lib/network.ts`:
  - `useOnline()` is backed by `expo-network`, with a shared, subscribed store.
  - The device counts as offline only when it is definitely not connected or the internet is definitely not reachable. When the state is unknown, it counts as online.
  - Check whether `features/ocr/online.ts` already does part of this. If it does, reuse that code and point `features/ocr/online.ts` at the new module.
- `isNetworkError(error)` returns true for:
  - "Network request failed", "Failed to fetch", a TypeError thrown by fetch, and an AbortError or timeout
  - Supabase `FunctionsFetchError` and other Supabase fetch errors
  - a Postgres or Supabase error carrying a network-ish code
  - any error raised while the device is offline (add an optional `online` parameter for this)

  Add unit tests.

**Hide network errors**
- `Notice` in `components/ui.tsx`: when `error` is set and the child is a string, or there is an `errorValue` prop, that `isNetworkError` matches, render nothing.
- About 65 screens use `<Notice error>{msg}</Notice>` with a string. Match on the message text through a helper `isNetworkMessage(msg)`, and add tests for it.

**Providers**
- The rooms, clubs, notifications, sync, career, journal and hisaab providers should stop putting network errors into their `error` state. Find every `setError(` in `features/*/provider.tsx` and `features/rooms/notifications.tsx`.
- Instead, call `perf.record('net', 0, msg)`.

## Task 2: NeedsInternet strip and action hints (REQ-OFF-020..031)

**The strip** (one, app-wide)
- NEW `mobile/src/components/offline-strip.tsx`, mounted once in the root layout above every screen, under the status bar. 24 pt, neutral background from the theme, text about 12 pt. Text, speed, Reduce Motion and screen reader rules: the owner decision.
- It takes its own height and moves the content down smoothly, without a jump and without covering a header. Check screens that draw behind the status bar, full-screen dialogs, and the keyboard.
- The animation runs natively and only while offline.
- No per-screen `NeedsInternet` strip.

**Action hints**
- Buttons that need the server ("Scan with AI", Send, Ask AI, "Find jobs") are disabled while offline, with a small grey caption: "Needs internet".
- A network failure mid-action shows a grey "Couldn't reach the server. Try again."
- Add an optional `offlineHint` prop to `Button`, or a wrapper component. Choose the cleaner option.

**Empty screens**
- When a category B screen has nothing cached, show a quiet empty state ("Connect to the internet to load clubs"), not an error box.

## Task 3: Overview silence, sync badge and quiet retry (REQ-OFF-050..060, 043)

**Overview**
- The Overview shows the app-wide strip while offline, and never a `SyncBadge`, a network error or a provider error notice.
- Remove the existing offline status component and the `PlannerNotice` from the Overview, unless `PlannerNotice` shows a non-network, real problem the student can fix. In that case keep it, but only for that problem.

**SyncBadge**
- Remove it from every screen.
- Keep it only on Settings → Sync status.
- Find every place it is used.

**Quiet retry**
- Network-caused sync failures retry quietly after 5 s, then 30 s, then 2 min, and immediately when the device comes back online. Find the offline sync engine in `src/lib/offline/`.
- Show a red error only after a non-network failure, or after more than 24 h of failed attempts, and only on the Sync status screen.

**Tests:** cover the pure backoff and escalation logic.
