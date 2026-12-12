# 030 Quiet offline UI

> ## Owner decision, 2026-12-12. This replaces everything below that differs.
> Picture: [offline-quiet.png](offline-quiet.png)
>
> 1. **One small strip for the whole app.** While offline, every screen, the Overview included, shows the same thin strip at the very top, under the phone's status bar: 24 pt high, quiet neutral background, small text that moves slowly from right to left (about 30 pt a second). Text: "You're offline · Your work is saved on this phone". No red, no icon, no button.
> 2. It lives in one place in the root layout. No screen builds its own offline line. It replaces the `NeedsInternet` strip for some screens (REQ-OFF-020 to 026) and the rule that the Overview shows nothing (REQ-OFF-050).
> 3. When the connection returns the strip disappears. No "Back online" message.
> 4. With Reduce Motion on, the text stands still. The screen reader says it once when the phone goes offline, not on every screen.
> 5. **Sync errors are never shown on any screen.** No sync badge, no "waiting to sync", no red box. Retrying is silent. The only place with sync details is Settings → Sync status. If changes really could not be saved to the account (not a network problem), that page says so, because hiding it there would hide lost work.
> 6. Network errors never show as red boxes. Red stays for real mistakes, such as a wrong password.
> 7. Buttons that need the internet stay off while offline with a small grey line, for example "Needs internet. Your text is kept." A page with nothing saved shows one quiet sentence.
> 8. Do not promise that chat messages send by themselves: they do not. The user sends again when online.

## Problem

When the device is offline, many screens show large red error boxes at the same time: one network error per feature, plus separate sync errors. The app looks broken, even though most features work from local data.

## Goal

- Offline status shows **only where internet is actually needed**.
- The Overview shows no error or offline message at all.
- Red is reserved for real mistakes the student can fix.

## Detecting connectivity

- **REQ-OFF-001** Add `@react-native-community/netinfo`, using the version that matches Expo SDK 57 (`npx expo install`). Expose it through a single hook, `useOnline()`, in `mobile/src/lib/network.ts`.
- **REQ-OFF-002** Treat the device as offline when `isConnected === false` or `isInternetReachable === false`. When the state is unknown (`null`), treat it as online, so the app never flashes an offline message during startup.
- **REQ-OFF-003** Add `isNetworkError(error)` in the same file. It returns `true` for:
  - fetch and Supabase network failures: "Network request failed", "Failed to fetch", `TypeError` from fetch, and timeouts or `AbortError` caused by a timeout
  - errors raised while `useOnline()` is false

  It needs unit tests.

## Screen categories

### A. Quiet screens: no offline UI at all

Overview, Classroom, Timetable, Deadlines, Exams, Study notes, Focus, Hisaab, Journal, Wellness, Activities history, Wardrobe, CV builder (editing), Settings and Profile (viewing).

- **REQ-OFF-010** These screens read local data. They show no offline banner, no network error box and no sync error box.
- **REQ-OFF-011** Changes are saved locally and sync on their own when the device is back online. This is the existing sync behaviour; only its error display changes.

### B. Internet screens: one calm strip at the top of the screen

Rooms (list, chat, reminders), Clubs (feed, chat, posts, members), AI Planner and Ask Kaivo, Career job search, timetable and datesheet photo import ("Scan with AI"), and sign-in and account actions.

- **REQ-OFF-020** These screens show a `NeedsInternet` strip just below the page header, only while offline.
- **REQ-OFF-021** Strip appearance:
  - height about 32 pt, warm neutral background (`warningMuted`), dark text
  - a small cloud-off icon
  - **not red**, no border, no shadow
- **REQ-OFF-022** The text is one line: "You're offline · `<what is unavailable>`". For example:
  - "You're offline · messages will send when you're back"
  - "You're offline · AI needs internet"
- **REQ-OFF-023** If the text is wider than the screen, it scrolls as a slow marquee: about 30 pt/s, looping, with a 2 s pause at the start of each loop. If it fits, it stays still.
- **REQ-OFF-024** When "Reduce motion" is on, the marquee never moves; the text truncates with "…". The screen reader reads the full text once, through `accessibilityLiveRegion="polite"`.
- **REQ-OFF-025** When the connection returns, the strip turns mint, shows "Back online" for 1.5 s, then collapses with a 200 ms height animation. It never pushes the layout abruptly.
- **REQ-OFF-026** Content already loaded stays visible under the strip. A screen that has nothing cached shows a single quiet empty state ("Connect to the internet to load clubs"), not an error box.

### C. Action-level hint

- **REQ-OFF-030** Buttons that need the server are disabled while offline and show a small grey "Needs internet" caption under the button. No red box is shown. Examples: "Scan with AI", "Send", "Ask AI" and "Find jobs".
- **REQ-OFF-031** If such an action fails because of the network while it is running, the button returns to normal and its caption shows "Couldn't reach the server. Try again." This text is grey, not red.

## Error display rules

- **REQ-OFF-040** `Notice error` (in `components/ui.tsx`) renders **nothing** when the message is a network error (`isNetworkError`). Because about 100 call sites use it, this single change covers them all.
- **REQ-OFF-041** Red `Notice error` stays for real problems only:
  - validation errors and wrong credentials
  - permission denied
  - storage or corrupted-data errors
  - a server rejection with a reason (for example 4xx with a message)
- **REQ-OFF-042** Provider-level errors (rooms, clubs, notifications, sync) that are network errors are not stored in each provider's `error` state. They are logged with `perf.record` only.
- **REQ-OFF-043** Sync failures caused by the network are retried quietly, with a backoff of 5 s, then 30 s, then 2 min, and immediately when the device comes back online.
  - Only after a non-network failure, or after more than 24 h of failed attempts, does Settings → Sync status show a red error.
  - Even then, it never shows on other screens.

## Overview (strict)

- **REQ-OFF-050** The Overview never shows:
  - an offline strip
  - a `SyncBadge`
  - a network error
  - a provider error notice
- **REQ-OFF-051** Any section whose data comes from the server (for example a club event) that is unavailable offline is simply hidden, following spec 028, REQ-OV-002.
- **REQ-OFF-052** The Ask Kaivo bar stays visible. When tapped offline, it opens the AI Planner, which shows its own strip (category B).

## Sync badge

- **REQ-OFF-060** `SyncBadge` ("N changes waiting to sync") is removed from category A screens and from the Overview. It is shown only on Settings → Sync status.

## Acceptance

| ID | Scenario | Expected |
|---|---|---|
| AC-01 | Airplane mode, open the app | Overview fully clean: no red, no strip, no badge |
| AC-02 | Airplane mode, add a deadline and a Hisaab expense | Saved; no message anywhere; both sync within 10 s after going online |
| AC-03 | Airplane mode, open Clubs | Calm strip at the top, cached posts visible, Send disabled with "Needs internet" |
| AC-04 | Long strip text | Marquee scrolls; with Reduce motion on it does not move |
| AC-05 | Reconnect on the Clubs screen | Strip shows "Back online" then collapses; content refreshes |
| AC-06 | Wrong password, offline | Strip on the sign-in screen; the wrong-password red error still appears when online |
| AC-07 | Count of red boxes while offline across all screens | 0 |
| AC-08 | Gates | `npx tsc --noEmit` is clean, lint shows only the 2 known errors, `npm test` passes, and there are new tests for `isNetworkError`, `useOnline` and the `Notice` filtering |

## Files expected to change

| Change | File |
|---|---|
| New | `mobile/src/lib/network.ts` |
| New | `mobile/src/components/needs-internet.tsx` |
| Edit | `mobile/src/components/ui.tsx` (`Notice`) |
| Edit | Category B screens (add the strip and disable buttons) |
| Edit | Providers (rooms, clubs, notifications, sync) to drop network errors |
| Edit | `overview.tsx` (no badge, no notices) |
| Edit | `package.json` (netinfo); needs a new APK build |
