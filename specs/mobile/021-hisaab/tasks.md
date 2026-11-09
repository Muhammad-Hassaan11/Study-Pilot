# Hisaab — Tasks

Task list by phase. `[P]` = can run in parallel with other `[P]` tasks in the same phase (different files). Each task's acceptance check is in [implementation.md](implementation.md) under the same number. Paths are relative to `mobile/`.

## Phase 1 — Core logic (no UI)

| ID | Task | Files | Spec |
|---|---|---|---|
| T1.1 | Types, defaults (6 categories + Other), `emptyHisaab`, `normaliseHisaab`, `serialiseHisaab` | `src/features/hisaab/model.ts`, `tests/hisaab-model.test.ts` | §8 |
| T1.2 [P] | Date and money helpers: `localDate(zone)`, `addDays`, `weekday`, `formatRs`, `dueChip` | `src/features/hisaab/format.ts`, `tests/hisaab-format.test.ts` | §6, FR-055 |
| T1.3 [P] | Keyword table and parser | `src/features/hisaab/keywords.ts`, `parser.ts`, `tests/hisaab-parser.test.ts` | FR-020–027, plan §5 |
| T1.4 | Cycle and summary: `cycleOf`, `summary`, `floor5` | `src/features/hisaab/stats.ts`, `tests/hisaab-stats.test.ts` | §9, FR-004, FR-011 |
| T1.5 | Budgets, to-watch, streak, week | `stats.ts`, tests | FR-031–032, §9 |
| T1.6 | Goals: ETA, set-asides, round-ups | `stats.ts`, `model.ts`, tests | FR-040–044 |
| T1.7 | Ledger: totals, net per person, returns, settled | `stats.ts`, `model.ts`, tests | FR-050–054 |
| T1.8 | Reducers: save report (replace day), add/edit/delete expense, income, goal moves, ledger entry, return, learn word | `model.ts`, tests | FR-024, FR-028 |

## Phase 2 — Provider and entry points

| ID | Task | Files | Spec |
|---|---|---|---|
| T2.1 | `HisaabProvider` + `useHisaab()` with encrypted storage, tail-queue persist, error state | `src/features/hisaab/provider.tsx` | plan §3 |
| T2.2 | Add provider to the app | `src/app/_layout.tsx` | plan §6 |
| T2.3 [P] | `wallet` icon | `src/components/icon.tsx` | FR-070 |
| T2.4 [P] | `Hisaab` tab name and `hisaab` shortcut | `src/components/ui.tsx`, `src/features/navigation/preferences.tsx` | FR-071 |
| T2.5 [P] | More menu "Money" group | `src/app/workspace.tsx` | FR-070 |
| T2.6 | Setup flow (3 steps + optional goal) and redirect guard | `src/app/hisaab-setup.tsx` | §6.10, FR-002 |

## Phase 3 — Home and evening report

| ID | Task | Files | Spec |
|---|---|---|---|
| T3.1 [P] | Palette (light/dark) | `components/palette.ts` | plan §7 |
| T3.2 [P] | Glass gullak SVG with animated liquid | `components/gullak.tsx` | §6.1 item 2 |
| T3.3 [P] | Category icons | `components/category-icon.tsx` | §6.2 item 4 |
| T3.4 [P] | Budget row | `components/budget-row.tsx` | §6.1 item 7, §6.4 |
| T3.5 [P] | Week bars | `components/week-bars.tsx` | §6.3 item 4, §6.6 |
| T3.6 [P] | Dusk header and receipt | `components/dusk-header.tsx`, `components/receipt.tsx` | §6.2, §6.3 |
| T3.7 | Shortcuts row | `components/shortcuts.tsx` | §6.1 item 6 |
| T3.8 | Home screen with all states | `src/app/hisaab.tsx` | §6.1 |
| T3.9 | Evening report: live parse, found card, item sheet, quick add, categories, nothing, save | `src/app/hisaab-report.tsx` | §6.2, FR-020–029 |
| T3.10 | Receipt view after save (receipt, goal, Boosts, week) | `src/app/hisaab-report.tsx` | §6.3 |
| T3.11 | New-cycle card and missed-days prompt | `src/app/hisaab.tsx` | FR-005, §10 |

## Phase 4 — Budgets, week, goals, boosts

| ID | Task | Files | Spec |
|---|---|---|---|
| T4.1 [P] | Semicircle gauge | `components/gauge.tsx` | §6.4 item 2 |
| T4.2 | Budgets screen + category sheet | `src/app/hisaab-budgets.tsx` | §6.4 |
| T4.3 [P] | This week screen with week navigation | `src/app/hisaab-week.tsx` | §6.6 |
| T4.4 [P] | Goals screen, new-goal sheet, add/take out/done/delete | `src/app/hisaab-goals.tsx` | §6.7 |
| T4.5 | Round ups wired to report save and Boosts switch | `provider.tsx`, `hisaab-report.tsx` | FR-043 |

## Phase 5 — Debit / Credit

| ID | Task | Files | Spec |
|---|---|---|---|
| T5.1 [P] | Ledger row and initials avatar with ring | `components/ledger-row.tsx` | §6.5 item 4 |
| T5.2 | Debit / Credit screen: tiles, filter, people row, list | `src/app/hisaab-ledger.tsx` | §6.5 |
| T5.3 | Add entry sheet (Credit/Debit switch, person picker) | `components/sheet.tsx`, `hisaab-ledger.tsx` | §6.5 item 5 |
| T5.4 | Person screen: timeline, mark returned / paid back, rename, delete | `src/app/hisaab-person.tsx` | §6.8 |
| T5.5 [P] | WhatsApp text and opener | `src/features/hisaab/whatsapp.ts`, tests | FR-056 |

## Phase 6 — Settings and reminders

| ID | Task | Files | Spec |
|---|---|---|---|
| T6.1 | Settings screen (allowance, income, categories, reminder, boosts, learned words, storage note, erase) | `src/app/hisaab-settings.tsx` | §6.9 |
| T6.2 | Evening reminders via reconciler | `src/features/hisaab/reminders.ts`, `provider.tsx` | FR-060–063 |
| T6.3 | Notification tap opens the report | existing notification response handler | FR-062 |

## Phase 7 — Polish and verification

| ID | Task | Spec |
|---|---|---|
| T7.1 | Dark mode pass on every screen | §12 |
| T7.2 | Reduced motion and 200% text scale pass | §12 |
| T7.3 | Accessibility labels and screen reader pass | §12 |
| T7.4 | Side-by-side mockup review, screenshots in `evidence/` | SC-6 |
| T7.5 | Timing checks (setup < 60 s, report < 30 s, home < 300 ms) | SC-1, SC-2, SC-5 |
| T7.6 | Release APK build and install on the phone | — |

## Dependencies

- Phase 1 blocks everything. T1.4 blocks T1.5–T1.7.
- T2.1 blocks all screens. T2.6 blocks T3.8.
- T3.1 blocks the other visual components.
- T5.3 blocks T5.4's "+ Add entry".
- T6.2 needs T1.8 (report save) and T2.1.
