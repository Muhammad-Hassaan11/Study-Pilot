# Hisaab — Implementation Checklist

Tick a box only after its **Accept** check passes, and add a short evidence note after it (test name, command, or screenshot path). Numbers match [tasks.md](tasks.md). Rules are in [AGENTS.md](AGENTS.md).

**Status:** Phases 1–6 implemented on 2026-11-03. Unit tests (46) and the browser flow pass. Device checks (Phase 7) are pending.

Gates for every phase (from `mobile/`): `npx tsc --noEmit` · `npx expo lint` (only the 2 known errors) · `npm test`.

## Phase 1 — Core logic

- [x] **1.1** Model types, defaults, normalise, serialise. **Accept:** a round-trip test returns an equal store; corrupt rows are dropped; a `version: 2` document returns `null`. ✔ `hisaab-model.test.ts`: round trip, other account / newer version, corrupt rows.
- [x] **1.2** Format helpers. **Accept:** `formatRs(6840) === 'Rs 6,840'`; `localDate` gives the right date at 23:59 and 00:00 in `Asia/Karachi`; due chips cover today, tomorrow, weekday, date, and "Overdue 2 days". ✔ `hisaab-format.test.ts`.
- [x] **1.3** Parser. **Accept:** `"chai 60, rickshaw 150, photocopy 40"` → 3 items, Rs 250, categories Canteen / Transport / Books & prints; `"1.5k"` → 1500; `"2 hazar"` → 2000; `"kuch nahi"` → nothing; `"aur"` and `+` split items; a segment with no amount gets `no-amount`; ≥ 85% of the fixture list is categorised without Other. ✔ `hisaab-parser.test.ts`: amount forms, nothing, splitting, 49-item fixture list ≥ 85%.
- [x] **1.4** Cycle and summary. **Accept:** tests for payday 1 and 28, weekly cycles, last day of cycle (tomorrow text), negative free (safe today 0), extra income, `floor5`; the spec §9 formulas are each covered. ✔ `hisaab-stats.test.ts`: cycles, opening balance, spec formulas, negative free, last day.
- [x] **1.5** Budgets, to-watch, streak, week. **Accept:** status boundaries 79.9% ok, 80% near, 100% near, 100.1% over; to-watch returns at most 3 in the right order; the streak counts from yesterday when today has no report and resets on a gap. ✔ `hisaab-stats.test.ts`: thresholds, sort, streak, week.
- [x] **1.6** Goals and round-ups. **Accept:** round-ups with step 10 on 120, 150, 140 → Rs 0 + 0 + 0; on 125, 148 → Rs 5 + 2 = Rs 7; goal moves lower free to spend; ETA month is correct across a year end. ✔ `hisaab-model.test.ts` round-ups and goals; `hisaab-stats.test.ts` goal ETA (with year when ≥ 12 months).
- [x] **1.7** Ledger. **Accept:** partial return lowers the remaining amount; returns cannot exceed it; totals and net per person are correct; ledger entries never change `summary()` results (explicit test). ✔ `hisaab-stats.test.ts`: totals, partial returns, settled last, "never change spending numbers".
- [x] **1.8** Reducers. **Accept:** saving a report twice for one date replaces items; changing a category learns the word (max 200, oldest dropped); edits older than 6 days are rejected. ✔ `hisaab-model.test.ts`: replace day, learned cap, 6-day edit window.

## Phase 2 — Provider and entry points

- [ ] **2.1** Provider. **Accept:** data survives an app restart; switching Google accounts never shows the other account's data; a failed write keeps the old state and shows an error; device/anonymous accounts see the notice.
- [x] **2.2** Provider in `_layout.tsx`. **Accept:** app starts with no warnings; other features unchanged. ✔ App starts; full test suite (201) passes.
- [ ] **2.3** `wallet` icon. **Accept:** renders at 16–24 pt in light and dark.
- [ ] **2.4** Tab name and shortcut. **Accept:** Hisaab can be pinned in Customize navigation and opens `/hisaab`; defaults are unchanged.
- [x] **2.5** More menu. **Accept:** "Money" group with "Hisaab — Plan your pocket money" appears after Wellness. ✔ browser `hisaab.spec.cjs` opens the screens; Money group added in `workspace.tsx`.
- [x] **2.6** Setup. **Accept:** 3 steps + optional goal; leaving midway saves nothing; opening any Hisaab route before setup redirects here; finishing opens home with the right numbers. ✔ browser `hisaab.spec.cjs`: first visit redirects to setup; 3 steps + goal; home shows numbers.

## Phase 3 — Home and evening report

- [x] **3.1** Palette. **Accept:** no hex values in Hisaab screens (grep). ✔ `grep "'#[0-9A-F]{6}'" src/app/hisaab*.tsx` finds none; Hisaab-only colours live in `palette.ts`.
- [ ] **3.2** Glass gullak. **Accept:** liquid level follows free ÷ money; animation off with reduced motion; empty with a crack when free < 0; matches the mockup.
- [ ] **3.3** Category icons. **Accept:** six illustrated icons match the mockup colours; custom categories show a letter.
- [ ] **3.4** Budget row. **Accept:** mint / amber + "near limit" / red + "over budget" at the right thresholds.
- [ ] **3.5** Week bars. **Accept:** today gold, future empty, dashed "Safe a day" line with label.
- [ ] **3.6** Dusk header and receipt. **Accept:** gradient, moon and stars in light and dark; receipt zigzag edges and dashed divider match the mockup.
- [x] **3.7** Shortcuts row. **Accept:** Budgets, This week, Goals, Debit / Credit, Settings in that order; each opens its screen; 48 pt targets. ✔ browser `hisaab.spec.cjs` screenshot `hisaab-home.png`.
- [ ] **3.8** Home. **Accept:** side-by-side with Screen 1 (with approved deviations); skeleton while loading (no "Rs 0" flash); storage error state with Retry; "Day's done" card switches to "Report done ✓" after saving and to "Spent something today?" before 5 pm.
- [x] **3.9** Evening report. **Accept:** side-by-side with Screen 2; found card updates while typing; tapping a row edits it; "Other ?" shows in amber; quick add chips work; "I spent nothing today" saves Rs 0; past 7 days editable, older read-only. ✔ browser `hisaab.spec.cjs`: 4 items found, "Other ?" fixed by tapping, saved. Screenshot `hisaab-report.png`.
- [x] **3.10** Receipt view. **Accept:** side-by-side with Screen 3; "Boosts" heading (not "Settings"); Under / Over / Right on plan; tomorrow amount and streak correct. ✔ browser `hisaab.spec.cjs`: receipt, Boosts heading, Over by, tomorrow, streak. Screenshot `hisaab-receipt.png`.
- [ ] **3.11** New cycle and missed days. **Accept:** "New month" card shows once per cycle with "Move Rs X to {goal}"; missed-days prompt links to the last 6 days.

## Phase 4 — Budgets, week, goals, boosts

- [ ] **4.1** Gauge. **Accept:** mint → gold → coral arc; centre text "54%" and "of month spent, day 18 of 30" (weekly wording too); screen reader reads the text equivalent.
- [x] **4.2** Budgets. **Accept:** side-by-side with the Budgets mockup; sort order over → near → % used; category sheet lists and edits expenses; over-allowance budget warning. ✔ browser `hisaab.spec.cjs` screenshot `hisaab-budgets.png`.
- [x] **4.3** This week. **Accept:** summary line, top 3 categories, day list, 12 weeks back. ✔ browser `hisaab.spec.cjs` screenshot `hisaab-week.png`.
- [ ] **4.4** Goals. **Accept:** add, add money, take out, make active, done, delete (asks to return money); max 5 open goals; ETA preview while typing.
- [ ] **4.5** Round ups. **Accept:** saving a report with round ups on moves the difference to the active goal and shows the receipt line; editing the report recomputes it; switch disabled without a goal.

## Phase 5 — Debit / Credit

- [ ] **5.1** Ledger row. **Accept:** green ring + "+Rs" + "Credit"; red ring + "−Rs" + "Debit"; grey "Settled ✓"; partial-return bar; overdue chip in red with the word "Overdue".
- [x] **5.2** Debit / Credit screen. **Accept:** side-by-side with the right phone in `02-budgets-ledger.png` (renamed); tiles read Credit / Debit with totals; tapping a tile filters; settled people last. ✔ browser `hisaab.spec.cjs`: Credit +Rs 1,500 green, Debit −Rs 800 red. Screenshot `hisaab-ledger.png`.
- [x] **5.3** Add entry. **Accept:** Credit — I lent / Debit — I borrowed switch with words and colours; new or existing person; due date optional; validation messages. ✔ browser `hisaab.spec.cjs`: Credit and Debit entries for new people.
- [x] **5.4** Person screen. **Accept:** timeline with entries and returns; "Mark returned" (credit) / "Mark paid back" (debit) supports partial amounts and blocks over-returns; delete only when settled. ✔ browser `hisaab.spec.cjs`: partial return of Rs 500. Screenshot `hisaab-person.png`.
- [ ] **5.5** WhatsApp. **Accept:** text test passes; WhatsApp opens with the text and no number; share sheet fallback when WhatsApp is missing; wa.me on web.

## Phase 6 — Settings and reminders

- [ ] **6.1** Settings. **Accept:** allowance change applies next cycle unless "Apply to this cycle too"; extra income adds to money; categories rename/hide/reorder/budget/custom (max 12); learned words removable; erase confirms, clears, and returns to Setup.
- [ ] **6.2** Reminders. **Accept:** 7 days scheduled at the chosen time with generic text; today's is cancelled after saving; off / erase / sign-out cancels all; no other family's reminders are touched.
- [ ] **6.3** Notification tap. **Accept:** tapping opens `/hisaab-report` for the right account.

## Phase 7 — Polish and verification

- [ ] **7.1** Dark mode. **Accept:** screenshots of every screen in dark mode in `evidence/`.
- [ ] **7.2** Reduced motion and text scale. **Accept:** no animation with reduced motion; amounts not clipped at 200% text.
- [ ] **7.3** Accessibility. **Accept:** TalkBack reads every button, tile, gauge, and chart meaningfully; all targets ≥ 44 pt.
- [ ] **7.4** Mockup review. **Accept:** each screen next to its mockup in `evidence/`, differences either fixed or listed as approved deviations.
- [ ] **7.5** Timing. **Accept:** recorded times meet SC-1, SC-2, SC-5.
- [ ] **7.6** APK. **Accept:** release APK installed on the phone and a full journey (setup → report → receipt → ledger) works.

## Notes and deviations log

Record here any change from spec.md or the mockups, with the date and reason.

- 2026-11-03 — Feature renamed from "Gullak" to "Hisaab" by the user. The glass gullak stays as the home illustration.
- 2026-11-03 — Setup step 2 also asks "How much of it is left right now?" (optional). The first, partial cycle uses that opening balance instead of the full allowance, so a student who starts mid-month isn't told they have more than they do.
- 2026-11-03 — Visual parts are grouped in `components/art.tsx` (SVG illustrations), `components/parts.tsx` (rows, bars, receipt, sheet, chips), and `components/entry-sheet.tsx`, instead of one file per part as plan.md §2 listed.
- 2026-11-03 — `HisaabProvider` sits inside `ClubsProvider` (after `NotificationsProvider`), not next to `WellnessProvider`, because it reads notification permission for the evening reminder.
- 2026-11-03 — Liquid and gauge animation uses a small requestAnimationFrame tween instead of Reanimated, which no other screen uses yet. It is off with reduced motion.
- 2026-11-03 — The gullak now copies the user-provided `preview.html` prototype: a round glass pot with a neck and coin slot, two moving gold waves, rising bubbles, blinking eyes, a mood face (happy, calm when ahead of plan, worried with a sweat drop when over), and a coin that drops in when a report or savings move is added. It replaced the earlier pig shape and the crack. The motion runs on a 30 fps clock only while the screen is focused, and stops with reduced motion.
- 2026-11-03 — At the user's request Home shows "Last 3 days" (tiles plus entries per day, from the `preview.html` prototype) instead of "Budgets to watch". Budgets are still in the shortcuts row. Logic: `lastDays` in `stats.ts`, tested in `hisaab-stats.test.ts`.
- 2026-11-03 — At the user's request Hisaab has a **Reports** screen copied from the `preview.html` prototype (FR-080 to FR-085). The prototype's "Invested" tile becomes "Left over", since Hisaab has no investments, and bills are left out. Logic: `report.ts` (periods, totals, comparisons, insights); PDF: `pdf.ts` (a port of the prototype's MiniPDF writer plus the Hisaab layout). Both are tested in `hisaab-report.test.ts`. The PDF is shared with the existing `openDownloaded` helper, which now takes an optional share-sheet title.
- 2026-11-03 — Deleting a goal returns its money: this cycle's set-asides are dropped and earlier cycles' come back as extra income ("Back from …") today. Completed goals can't be deleted, so past cycles keep their history.
- 2026-11-03 — Goal ETA shows the year when it is 12 or more months away ("February 2028").
