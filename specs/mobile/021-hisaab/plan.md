# Hisaab — Implementation Plan

Read [spec.md](spec.md) first (what and why). This file covers how. The task breakdown is in [tasks.md](tasks.md) and the checklist with acceptance checks is in [implementation.md](implementation.md).

## 1. Summary

Hisaab is a mobile-only, local-first feature. All logic lives in pure TypeScript modules with node tests. One React provider loads and saves an encrypted JSON document per Google account, following the Wellness provider pattern. Ten Expo Router screens render the approved mockups using existing theme tokens and UI primitives. Evening reminders reuse the shared reminder reconciler. No backend, migration, or Edge Function is needed in v1.

## 2. Architecture

```
mobile/src/features/hisaab/
  model.ts          types, defaults, normalise/serialise, pure reducers (add report, add entry, …)
  parser.ts         one-line entry → items (amounts, labels, categories)
  keywords.ts       built-in keyword table (English + Roman Urdu)
  stats.ts          cycle, free, safe today, tomorrow, pace, budgets, streak, week, goal ETA
  format.ts         Rs formatting, due chips, dates in profile timezone
  provider.tsx      HisaabProvider + useHisaab() (load, persist queue, actions)
  reminders.ts      evening reminder → createReminderReconciler({ family: 'hisaab', limit: 7 })
  whatsapp.ts       reminder text + open WhatsApp / share sheet
  components/
    gullak.tsx       glass piggy bank SVG with golden liquid level
    gauge.tsx        semicircle gauge (Budgets)
    week-bars.tsx    Mon–Sun bars with dashed safe line
    receipt.tsx      zigzag paper ticket
    category-icon.tsx round illustrated category icons
    budget-row.tsx   icon + name + left + bar + status tag
    ledger-row.tsx   avatar ring + note + due chip + signed amount + word
    dusk-header.tsx  indigo → peach gradient, stars, moon
    shortcuts.tsx    home shortcuts row
    sheet.tsx        bottom sheet used by item edit, add entry, mark returned (reuse Dialog if it fits)

mobile/src/app/
  hisaab.tsx  hisaab-setup.tsx  hisaab-report.tsx  hisaab-budgets.tsx  hisaab-week.tsx
  hisaab-goals.tsx  hisaab-ledger.tsx  hisaab-person.tsx  hisaab-settings.tsx

mobile/tests/
  hisaab-parser.test.ts  hisaab-stats.test.ts  hisaab-model.test.ts  hisaab-format.test.ts
```

Rules:
- `model.ts`, `parser.ts`, `keywords.ts`, `stats.ts`, `format.ts` import nothing from React Native or Expo, so they run under `node --experimental-strip-types --test`.
- Screens never compute numbers themselves. They call `stats.ts` through memoised selectors in the provider.
- Shared visuals go into `features/hisaab/components/`. Only promote to `src/components/` if another feature needs them.

## 3. Storage

- Key: `studypilot.hisaab.v1.${owner}`, stored with `readPrivate` / `writePrivate` from `@/features/writing/private-storage` (encrypted at rest).
- `owner` = account id for Google accounts only. Other account kinds get the "needs a connected Google account" notice and no storage.
- Provider shape copies `features/wellness/provider.tsx`:
  - Outer `HisaabProvider` reads `useFoundation()` and renders `<Owned key={account?.id ?? 'none'} owner={owner}>`, so switching accounts remounts and never shows the previous account's data.
  - `persist(change)` chains on a tail promise: apply `change` to the latest state, write, then `setStore`. If the write fails, keep the old state and surface an error (spec §10).
- Document shape (version 1):

```ts
type HisaabStore = {
  version: 1;
  setup: { allowance: number; frequency: 'monthly' | 'weekly'; payday: number; startedOn: string; pending?: { allowance: number; frequency: 'monthly' | 'weekly'; payday: number } } | null;
  categories: Category[];
  expenses: Expense[];
  reports: Record<string, Report>;   // keyed by YYYY-MM-DD
  incomes: Income[];
  goals: Goal[];
  goalMoves: GoalMove[];
  people: Person[];
  ledger: LedgerEntry[];
  settings: { reminder: { on: boolean; time: string }; roundUp: { on: boolean; step: 10 | 50 | 100 }; learned: Record<string, string> };
  seenCycle?: string;                // start date of the last cycle whose "New month" card was shown
};
```

- `normaliseHisaab(raw)` validates every field, drops invalid rows, clamps amounts, and returns `null` for unknown future versions (show the storage error, never overwrite).
- Size: about 100 bytes per expense; a year of daily use (~1,500 items) stays well under 300 KB.

Sync (later phase, not v1): mirror Journal (`mutate_mobile_journal` style RPC, pending queue, revisions). Keep IDs as UUIDs and every mutation as a pure reducer now so sync can be added without reshaping data.

## 4. Calculations (`stats.ts`)

Implements spec §9 exactly. Main exports:

```ts
cycleOf(setup, today): { start: string; end: string; days: number; dayIndex: number; daysLeft: number; nextPayday: string }
summary(store, today): { money; spent; setAside; free; freeAtStart; safeToday; remainingToday; tomorrow; pace; gaugePct; spentToday }
budgets(store, today): Array<{ category; spent; budget; left; pct; status: 'ok' | 'near' | 'over' | 'none' }>
toWatch(store, today): first 3 budgeted rows by pct desc, then spent desc
streak(store, today): number
week(store, today, offset = 0): { days: Array<{ date; total; isToday; future }>; total; safe }
goalEta(goal, saved, today): { remaining; month?: string }
ledgerTotals(store): { credit; debit; people: Array<{ person; net; open; latest; due? }> }
floor5(n)
```

Dates are plain `YYYY-MM-DD` strings computed in the profile timezone (`profile.timezone`, fallback `UTC`) via a small `localDate(zone, now)` helper in `format.ts`. All date maths works on these strings, never on device-local `Date` objects.

## 5. Parser (`parser.ts`, `keywords.ts`)

Ported from the Hisaab prototype's `parseSpend` / `parseSegment`, adapted for students.

Steps:
1. Lower-case; normalise `،` and `؛` to commas; trim.
2. Whole input matches the "nothing" pattern (`nothing( today)?|kuch na(h)?i|zero|0|no spend`) → `{ nothing: true, items: [] }`.
3. Split on `,`, new line, `+`, ` and `, ` aur `, and `&` only when both sides contain an amount.
4. In each segment find one amount: `(rs\.?\s*)?(\d[\d,]*(\.\d+)?)\s*(k|hazar|hazaar|lakh)?`. Multipliers: k / hazar / hazaar = 1,000, lakh = 100,000. Round to whole rupees.
5. The rest is the label. Remove filler words ("ka", "ki", "ke", "for", "on", "pe", "per", "rs").
6. Category: typed category name → learned word → keyword table → Other (`uncertain: true`).

Starter keyword table (extend as tests find gaps):

| Category | Keywords |
|---|---|
| Canteen | chai, tea, coffee, samosa, pakora, roll, paratha, biryani, burger, shawarma, fries, juice, cold drink, coke, pepsi, water, lunch, breakfast, nashta, khana, canteen, cafe, dhaba, sandwich, chips, biscuit, lassi, ice cream |
| Transport | rickshaw, rikshaw, auto, bus, van, wagon, metro, careem, uber, indrive, bykea, taxi, petrol, fuel, fare, kiraya, qingqi, chingchi, train |
| Books & prints | photocopy, copy, print, printout, notes, book, kitab, register, pen, pencil, stationery, file, assignment, binding, lab manual |
| Mobile load | load, balance, package, bundle, recharge, easyload, internet, data, sim |
| Outings | movie, cinema, outing, party, treat, birthday, gift, game, gaming, pizza, kfc, mcdonalds, dinner, trip |
| Fees | fee, fees, fine, dues, admission, exam fee, registration, society |
| Other | everything else |

Output:

```ts
type ParsedItem = { label: string; amount: number | null; category: string; uncertain: boolean; error?: 'no-amount' | 'range' };
type Parsed = { nothing: boolean; items: ParsedItem[]; total: number };
```

Target: at least 85% correct categories on the fixture list in `hisaab-parser.test.ts` (spec SC-3).

## 6. Screens and navigation

| Route | File | Mockup |
|---|---|---|
| `/hisaab` | `app/hisaab.tsx` | Screen 1 |
| `/hisaab-setup` | `app/hisaab-setup.tsx` | — (uses home styles) |
| `/hisaab-report` (`?date=`, `?done=1`) | `app/hisaab-report.tsx` | Screens 2 and 3 |
| `/hisaab-budgets` | `app/hisaab-budgets.tsx` | Budgets |
| `/hisaab-week` | `app/hisaab-week.tsx` | This week card, full screen |
| `/hisaab-goals` | `app/hisaab-goals.tsx` | Saving for card |
| `/hisaab-ledger` | `app/hisaab-ledger.tsx` | Debit / Credit |
| `/hisaab-person` (`?id=`) | `app/hisaab-person.tsx` | Person khaata |
| `/hisaab-settings` | `app/hisaab-settings.tsx` | — |

Integration points:
- `app/_layout.tsx`: wrap with `<HisaabProvider>` next to `<WellnessProvider>`.
- `app/workspace.tsx`: add a group `{ title: 'Money', rows: [['Hisaab', 'Plan your pocket money', 'wallet', '/hisaab']] }` after Wellness.
- `components/icon.tsx`: add a `wallet` icon path to `IconName`.
- `components/ui.tsx`: add `'Hisaab'` to `TabName`.
- `features/navigation/preferences.tsx`: add `'hisaab'` to `shortcutIds` and `shortcuts` (`{ id: 'hisaab', name: 'Hisaab', icon: 'wallet', href: '/hisaab' }`). Defaults stay `['courses', 'focus']`.
- Hisaab screens use `<Screen tab="Hisaab">` only when Hisaab is a pinned shortcut; otherwise `tab="More"` (follow how Clubs decides).

## 7. Visual implementation

- Colours come only from `useStudyTheme().colors`. New fixed colours used only by Hisaab (dusk gradient stops, liquid gold highlight, coral gauge end) are declared once in `features/hisaab/components/palette.ts` with light and dark values and a comment. Do not hard-code hex values in screens.
- Gradients (dusk header, gauge, liquid) use `react-native-svg` `LinearGradient` (already installed; `expo-linear-gradient` is not).
- Category icons: round coloured circles with a simple illustrated glyph (burger, rickshaw, books, phone, popcorn, grad cap) drawn as small SVGs in `category-icon.tsx`, matching the mockup colours (mint, gold, coral, slate, peach, lavender). Custom categories use a letter in a circle.
- The glass gullak: an SVG with a translucent body, outline, ear, snout, legs, coin slot, a liquid `Rect` clipped to the body, and a soft highlight. The liquid height animates with Reanimated `withTiming(400)`; reduced motion sets it instantly.
- Receipt zigzag edges: an SVG `Path` row at top and bottom.
- Fonts: display = `fonts.display`, body = `fonts.regular` / `fonts.semibold` from tokens.
- Layout: screen inset 22, card radius 16 (as other cards), main buttons 48 pt high.

## 8. Reminders

`features/hisaab/reminders.ts` copies `features/clubs/reminder-platform.ts`:
- `createReminderReconciler({ family: 'hisaab', limit: 7, … })`.
- Desired reminders = the next 7 days at the chosen time, minus today if today's report is saved or the time has passed.
- Generic content (spec FR-062), `data.target = '/hisaab-report'`, channel `study-reminders`.
- Reconcile after load, after each report save, and after reminder settings change. `cancelOwner` on erase and sign-out.
- Check the shared device slot budget (about 60) with the existing families before merging; Hisaab uses at most 7.
- Make sure the notification tap handler routes `target` (check how club reminders route).

## 9. WhatsApp

`whatsapp.ts`:
- `reminderText(name, remaining, note, date)` (pure, tested).
- `openWhatsApp(text)`: try `Linking.openURL('whatsapp://send?text=' + encodeURIComponent(text))`; if it can't open, use `Share.share({ message: text })`. On web use `https://wa.me/?text=…`.

## 10. Testing

- Unit tests (node): parser fixtures (amount forms, Roman Urdu, nothing, multi-item, errors), every §9 formula including cycle edges (payday 1 and 28, weekly, last day, negative free, mid-cycle frequency change), budgets status thresholds (79.9 / 80 / 100 / 100.1%), streak gaps, round-ups, goal ETA, ledger totals and partial returns, normalise of corrupt data.
- Type and lint: `npx tsc --noEmit`, `npx expo lint` (only the 2 known errors in offline-status.tsx and workout-detail.tsx).
- Manual: a side-by-side review of each screen against the mockups in light and dark mode, with screenshots saved to `specs/mobile/021-hisaab/evidence/`.

## 11. Phases

1. **Core logic:** model, parser, keywords, stats, format + tests. No UI.
2. **Provider and entry points:** provider, storage, navigation, icon, More menu, setup flow.
3. **Home and evening report:** gullak illustration, home, report, receipt, week bars.
4. **Budgets, week, goals, boosts.**
5. **Debit / Credit:** ledger list, add entry, person screen, WhatsApp.
6. **Settings and reminders.**
7. **Polish and verification:** dark mode, reduced motion, accessibility labels, mockup review, APK build.

Each phase ends with tsc, lint, and tests passing. Do not start a phase before the previous one passes.

## 12. Risks

| Risk | Mitigation |
|---|---|
| Parser guesses wrong category | "Other ?" marking, one-tap fix, learned words |
| Data loss (local only) | Encrypted storage + tail-queue writes; honest "this device only" note; sync is the next phase |
| Timezone bugs at midnight | All dates from profile timezone via one helper; tests at 23:59 / 00:00 |
| Reminder slot pressure | Limit 7; reconcile like clubs |
| Mockup drift | Side-by-side review is a release gate (SC-6) |
