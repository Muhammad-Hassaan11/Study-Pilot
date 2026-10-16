# Offline interface and recovery

Date: 2026-10-14. Scope: Expo mobile app; reference images supplied in chat.

## Experience

Use the existing cream, mint, dark teal, serif headings and gold AI navigation. All content and pending counts come from the signed-in user's records, never the example names or counts in the images. Support narrow screens, large text, dark theme, screen readers and persistent bottom navigation.

### Phase 1 — Shared state and Overview

- Observe initial connectivity, network changes and foreground return. Unknown connectivity is not automatically offline.
- Show a mint offline banner below the greeting, a Review sync action, and an amber badge with the real personal outbox count (omit zero).
- Follow-up: use the same compact amber pending-count badge for the app-wide sync notice. Tap the badge to review details; avoid a large notice plus separate button. Preserve visible sign-in/review/unavailable status when action is required.
- Put study streak before the next class. Preserve cached personal data and existing editing/navigation.
- Show a dismissible reconnect explanation above the tabs. Do not promise automatic sync when the build has disabled it or authentication/review is required.
- Keep the existing sync lifecycle running; avoid duplicate global banners on Overview.

### Phase 2 — AI interruption

- Show the reference-style resting cloud illustration, category pills, “AI is taking a short break”, explanatory copy, Try again, Open timetable and service status.
- Show this state for known offline connectivity, failed initial service access or disabled capabilities. Retry must actually check capabilities and reload the conversation, with a busy state.
- Disable send, recording and chat editing while unavailable; retain typed drafts and pending request IDs across restart. Restore local state independently of network requests so a failed load cannot erase drafts.
- Never resend a pending mutation automatically. Existing save-status recovery remains available once service access returns.

### Phase 3 — Project rooms and drafts

- On transient network failures show “Can't refresh rooms”, Retry and the most recently downloaded room previews, marked saved/read-only. Persist previews per account, without enabling offline shared editing or invitation redemption.
- Successful refresh replaces previews; explicit authorization failures purge previews. Cached previews may be stale and do not prove current membership. Account switches must isolate all data.
- Persist new-room drafts per account, including stable creation and operation IDs for safe retries. Restore them after navigation/restart; expose a draft card on Projects. Draft publication is explicit when online; never claim a local draft is a shared room or include it in the personal sync count.
- Save draft locally before publishing, preserve it on failure, remove it only after successful publication. Show storage failures honestly. Join remains online-only.
- Present room cards with member avatars, progress, and paired create/join actions, using actual data.

### Phase 4 — Verification

- Run mobile lint, typecheck and existing domain tests; add targeted tests for state/caching policy where useful.
- Verify web bundling and inspect the rendered screens if a local preview is available.
- Record results and remaining native airplane-mode/restart acceptance explicitly; do not label unperformed device tests as passed.

## Acceptance scenarios

1. Download personal records, disconnect: Overview retains records, shows offline status and accurate pending count; Review sync opens the existing recovery screen.
2. Open AI offline with a previously saved draft: resting screen appears and the draft survives. Retry while offline does not submit it; successful retry restores chat.
3. Load rooms, then disconnect/restart: saved previews are visible, labeled stale/read-only. Authorization rejection removes cached previews.
4. Create a local room draft, leave/restart and reopen: all fields and IDs survive. Failed publication preserves draft; successful retry does not duplicate the room.
5. Change accounts: neither previews nor drafts leak to the new account. Empty cache never produces fabricated rooms.

## Dependencies

Existing 012 personal sync infrastructure remains authoritative. This adds an offline presentation layer and local room drafts, not offline collaborative mutation support. Expo SDK 57 reference checked before implementation: https://docs.expo.dev/versions/v57.0.0/.
