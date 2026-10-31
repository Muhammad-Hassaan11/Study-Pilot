# 015 — Wellness: log a workout, capture feeling, review it later

## Problem

There is no way for the user to record a workout. The design shows an
end-to-end flow:

1. A **Wellness overview** with a prominent "Log workout" primary CTA,
   a weekly active-days ring, a "How are you feeling?" quick row, and
   a "Recent moments" list of past entries.
2. A **Build-your-workout picker** with 7 muscle-group tabs
   (Chest, Back, Shoulders, Legs, Biceps, Triceps, Core) and a 4×2
   grid of exercise tiles per tab.
3. A **mandatory feeling screen** after Finish: one of
   Great / Good / Okay / Low / Tired must be picked. A note is
   optional. Nothing is saved until a feeling is chosen.
4. A **workout detail screen** opened from any Recent-moments row,
   with the summary card, the exercises list, the user's note, a
   journal prompt, and Edit / Repeat actions.

None of this exists in the app today.

## Goal

Ship the four screens above, backed by an offline-first SQLite store
that mirrors the pattern used in `features/journal/model.ts` and
`features/study/model.ts`.

Visual parity with the mocks (images 1, 2–8, 9, 10):

- **Overview**: weekly active-days card with 7 day circles and a
  centered leaf progress ring; dark-green "Log workout" bar with
  dumbbell icon and chevron; "How are you feeling?" row of 5
  emoji circles with "Add a note" chip; "Recent moments" list.
- **Picker**: 7 muscle-group pills in a horizontally scrollable row —
  selected pill = dark-green filled tile with white icon; grid of 8
  exercises per group (circular tiles, selected = dark-green bg +
  white glyph + ✓ badge, unselected = pale sage bg + dark-green
  glyph); "Selected · N exercises" card with removable chips;
  helper text "Sets, reps and weight are optional."; filled "Finish
  workout" button; outline "+ Add custom exercise".
- **Feeling screen** (full screen, not a sheet): "FINAL STEP"
  eyebrow, "How are you feeling?" title, "Choose one feeling to
  finish your workout." subtitle, a "Today's workout · N
  exercises" summary card showing the picker's selections as
  read-only chips, a row of 5 feeling circles (selected = outer
  ring + ✓ badge), an "Anything you want to remember?" note field
  with an "Optional" chip, helper line "Your workout will appear in
  Recent moments.", filled "Save workout" button (disabled until a
  feeling is picked).
- **Detail**: "Completed" chip, "Yesterday · 30 min", summary row
  (duration, exercise count, feeling, dumbbell), Exercises list with
  three green ✓ set circles per row, "Your note" with Edit, "Reflect
  in Daily Journal" prompt card, "Edit workout" (outline) + "Repeat
  workout" (filled).

## Non-goals

- No reps/sets/weight input UI. The detail screen renders a static
  "3 sets × 8 reps" placeholder from stored defaults. A real set
  editor is a later spec.
- No "Add custom exercise" implementation — the button renders and
  opens a "Coming soon" toast or sheet.
- No calendar/timetable integration and no reminders.
- No new sync-server contract. The new tables ride on the existing
  offline SQLite layer and the current sync wiring (`subscribeSync`,
  `useOffline`) as-is.
- No automatic journal entry. The "Reflect in Daily Journal" card is
  a navigation link to the existing journal feature.
- The "4-day streak" chip and the week ring reuse whatever source
  currently powers Overview's active-day counting; no new streak
  logic.

## Approach

### Data model (offline-first SQLite, pattern from `features/journal/model.ts`)

New tables, created in a migration inside
`mobile/src/features/wellness/model.ts`:

- `workout_session`
  - `id TEXT PRIMARY KEY`
  - `started_at INTEGER NOT NULL`  (ms epoch, picker open time)
  - `finished_at INTEGER NOT NULL` (ms epoch, feeling-save time)
  - `duration_min INTEGER NOT NULL`
  - `feeling TEXT NOT NULL CHECK (feeling IN ('great','good','okay','low','tired'))`
  - `note TEXT`
  - `created_at INTEGER NOT NULL`
  - `updated_at INTEGER NOT NULL`
- `workout_exercise`
  - `id TEXT PRIMARY KEY`
  - `session_id TEXT NOT NULL REFERENCES workout_session(id) ON DELETE CASCADE`
  - `catalog_id TEXT NOT NULL`
  - `name TEXT NOT NULL`
  - `muscle_group TEXT NOT NULL`
  - `sets INTEGER NOT NULL DEFAULT 3`
  - `reps INTEGER NOT NULL DEFAULT 8`
  - `position INTEGER NOT NULL`

Static exercise catalog lives in `features/wellness/catalog.ts` — a
plain TS array, 7 groups × 8 exercises, labels taken verbatim from
the mocks. Each entry carries an `iconKey` the tile component maps
to an existing icon.

### Files

- `mobile/src/features/wellness/`
  - `model.ts` — schema, migrations, CRUD (`createSession`,
    `listSessions`, `getSession`, `updateNote`, `deleteSession`).
  - `provider.tsx` — context exposing `sessions`, `createSession`,
    `getSession`, `updateNote`. Wraps the model and triggers
    re-reads on write.
  - `catalog.ts` — static catalog.
  - `overview.tsx` — the Wellness home screen contents (image 9).
  - `log-workout.tsx` — picker screen (images 2–8).
  - `feeling-screen.tsx` — final-step screen (image 10).
  - `workout-detail.tsx` — detail screen (image 1).
  - `components/`
    - `muscle-group-tabs.tsx`
    - `exercise-tile.tsx`
    - `selected-chips.tsx`
    - `feeling-pill.tsx`
    - `week-ring.tsx`
    - `recent-moments-list.tsx`

### Routes (Expo Router)

- `app/wellness/index.tsx` — overview.
- `app/wellness/log.tsx` — picker.
- `app/wellness/feeling.tsx` — final-step screen; receives selected
  exercise ids via route params or a tiny in-memory "draft" store on
  the provider (preferred, so the back button preserves selection).
- `app/wellness/[sessionId].tsx` — detail.

The provider holds a `draft: { exercises: CatalogEntry[], startedAt:
number } | null` field so navigation between picker and feeling
screen does not lose state and the back arrow on the feeling screen
returns the user to the picker with their selection intact.

### Theme tokens (added to `mobile/src/theme/tokens.ts`)

- `tileSelectedBg`, `tileSelectedFg`
- `tileMutedBg`, `tileMutedFg`
- `feelingGreatBg`, `feelingGoodBg`, `feelingOkayBg`,
  `feelingLowBg`, `feelingTiredBg` (background pairs for the 5
  circles in image 9 / image 10).
- `completedChipBg`, `completedChipFg` (for the "Completed" chip on
  the detail screen).

All added for both light and dark palettes.

## Acceptance

- Tapping "Log workout" from Wellness opens the picker on the Chest
  tab with no selection.
- Tapping a tile toggles its selection; the ✓ badge appears top-right
  of selected tiles; the "Selected · N exercises" card updates;
  tapping × on a chip removes that exercise.
- Selections persist when the user switches muscle-group tabs.
- "Finish workout" is disabled when 0 exercises are selected.
- Tapping Finish navigates to the feeling screen. The summary card at
  the top of that screen shows the same selected exercises as chips.
- "Save workout" is disabled until one of the 5 feelings is picked.
  Picking a feeling enables it; tapping Save writes a
  `workout_session` row plus one `workout_exercise` row per
  selection and navigates to the detail screen for the new session.
- The back arrow on the feeling screen returns to the picker with the
  prior selection intact.
- The detail screen matches image 1: title, "Completed" chip,
  relative date + duration, summary card, exercises list with three
  green ✓ circles per row, "Your note" with Edit (opens a small
  editor that writes to `workout_session.note`), "Reflect in Daily
  Journal" card navigating to the existing journal feature, "Edit
  workout" (outline) and "Repeat workout" (filled).
- "Repeat workout" opens the picker pre-populated with that
  session's exercises.
- The new session appears at the top of "Recent moments" on the
  overview with the correct relative date and duration.
- `grep -nE '#[0-9A-Fa-f]{3,8}' mobile/src/features/wellness`
  returns nothing — every color comes from the theme.
- `npm --prefix mobile run typecheck` is clean.
- Nothing outside `mobile/src/features/wellness/`,
  `mobile/src/theme/tokens.ts`, and the four new files under
  `mobile/app/wellness/` is modified by this spec, except the app
  root where the new provider is wired in beside the existing
  journal provider.
