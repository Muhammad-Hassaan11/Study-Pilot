# 014 — Consolidate the offline/sync UI on Overview

## Problem

When the app is offline, the Overview screen shows three stacked
offline/sync surfaces at once:

1. A green top card: *"You're offline / Your saved changes are kept on
   this device"* with a "Sync status" button.
2. An orange pill: *"1 change waiting to sync"*.
3. A green footer toast above the tab bar: *"We'll sync automatically
   when you're back online and the app is open"* with an X.

Issues:

- Surfaces 1 and 3 repeat the same reassurance.
- The footer toast's X only updates a local `useState`
  (`offline-status.tsx:13`), so it reappears on every remount —
  navigation, tab switch, and app restart all bring it back.
- The sync pill in `sync-badge.tsx:10-12` hard-codes `#FFE1A3` and
  `#49320C`, breaking the design-system rule "every repeated visual
  value is a token" (per the official Expo `expo-design-system` skill).

## Goal

- One offline surface on Overview — the top card is the single source
  of truth, with the automatic-sync sentence folded into its body.
- The footer toast is a one-time hint whose dismissal survives
  remounts and app restarts.
- Pill colors come from the theme, not hex literals.

## Non-goals

- No changes to sync behavior, the `/sync-status` screen, routing,
  `useOffline`, or `subscribeSync`.
- No change to the orange pill's behavior or placement.
- No new styling library or state container.

## Approach

1. **Fold reassurance into the top card.** In
   `mobile/src/features/study/offline-status.tsx` at the body-text
   line, when `offline` is true and `automatic` is true, append
   *"We'll sync automatically when you're back online."* The web
   branch copy stays as-is.

2. **Persist footer-toast dismissal.** In the same file:
   - Use AsyncStorage key `studypilot.offline-hint.dismissed`.
   - On mount, read it (native only) and seed `dismissed` from the
     stored value.
   - On X press, write `"1"` to the key before setting state.
   - Guard reads and writes with `Platform.OS !== 'web'`. Reuse the
     existing `@react-native-async-storage/async-storage` dependency.

3. **Tokenize pill colors.** In
   `mobile/src/components/sync-badge.tsx`, pull colors through
   `useStudyTheme()` and replace `#FFE1A3` → `colors.warningMuted`,
   `#49320C` → `colors.warningLabel`.

4. **Add warning tokens to the theme if missing.** In
   `@/theme/provider`, check for an existing warning pair. If one
   fits, use it; if not, add `warningMuted` (background) and
   `warningLabel` (foreground) with the current pill values as the
   starting point in both light and dark palettes.

## Acceptance

- Reconnecting-after-offline run on native: top card appears once with
  the folded sentence, pill appears, footer toast appears **once**;
  tapping X dismisses it for good (survives navigation + app
  restart).
- Web build: web body copy still renders; no AsyncStorage error
  (reads/writes are gated by `Platform.OS !== 'web'`).
- `grep -nE '#[0-9A-Fa-f]{3,8}' mobile/src/components/sync-badge.tsx`
  returns nothing.
- `npm --prefix mobile run typecheck` is clean.
- No file outside the three listed above is modified.
