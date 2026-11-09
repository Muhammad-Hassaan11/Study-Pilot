# AGENTS.md — Hisaab

Instructions for any agent building Hisaab. Read this before touching code, then [spec.md](spec.md) (what and why), [plan.md](plan.md) (how), [tasks.md](tasks.md) (task list), [implementation.md](implementation.md) (checklist), and [images/README.md](images/README.md) (approved mockups).

## Mission

Build Hisaab, a student pocket-money planner: one trusted "safe to spend today" number, a one-line evening report, category budgets, savings goals with round-ups, and a Debit / Credit record of money between friends. The screens must look like the approved mockups.

## Hard constraints

- **Expo SDK 57 / React Native 0.86.** Read the versioned Expo docs before using any Expo API (`expo-notifications`, `expo-sharing`, `expo-image`, Reanimated). Do not rely on memory.
- **Install packages with `npx expo install`**, never bare `npm install`. Prefer what is already installed: `react-native-svg` (gradients, gauge, gullak), Reanimated, `expo-notifications`. Do not add `expo-linear-gradient` or a chart library.
- **Local only in v1.** No Supabase tables, RPCs, migrations, or Edge Functions. Data goes through `readPrivate` / `writePrivate` (encrypted). Any backend work needs a new spec section and the user's approval; the user runs `supabase db push` themselves.
- **Pure logic first.** `model.ts`, `parser.ts`, `keywords.ts`, `stats.ts`, `format.ts` must not import React, React Native, or Expo. Every number on screen comes from `stats.ts`.
- **Gates before "done":** from `mobile/`, run `npx tsc --noEmit`, `npx expo lint` (only the 2 existing errors in offline-status.tsx and workout-detail.tsx are allowed), and `npm test`. All Hisaab tests must pass.
- **Phase order:** follow plan.md §11. Finish and verify a phase before starting the next.

## Product guardrails (do not break these)

1. **Credit = green = money you will receive (you lent). Debit = red = money you owe (you borrowed).** Never swap them.
2. **Credit and Debit never touch spending.** They must not change free to spend, safe today, budgets, goals, the week chart, or the streak.
3. **Colour is never the only signal.** Always show the words Credit / Debit, the + / − sign, and tags like "near limit", "over budget", "Overdue", "Settled ✓".
4. **Never suggest spending money that isn't there.** Safe numbers round down to Rs 5 and are never negative.
5. **Names are fixed:** feature "Hisaab"; screen "Debit / Credit" (never "Lena Dena"); the Screen 3 card is "Boosts" (not "Settings"); the illustration is the glass gullak.
6. **Privacy:** data is per account and encrypted; another account's data must never appear, even for one frame. Notifications never show amounts, names, or notes. Logs never include them either.
7. **WhatsApp is user-sent.** Only prepare text and open WhatsApp or the share sheet. Never store phone numbers or send anything automatically.
8. **Honest states:** show loading, empty, error, and saved states clearly. Never show "Rs 0" while data is loading, and never treat failed storage as empty data.
9. **Match the mockups.** Layout, order, copy, and colours follow the images, apart from the approved deviations in images/README.md. If something in the mockup conflicts with the spec, the spec wins; record it in implementation.md.

## Code conventions

- Follow the surrounding code: compact style, `useStudyTheme()` colours, `fonts` from tokens, `Txt`, `Touch`, `Button`, `Screen`, `Notice`, `Dialog` from `components/ui.tsx`, `Icon` from `components/icon.tsx`.
- No hard-coded hex colours in screens. Hisaab-only colours live in `features/hisaab/components/palette.ts` with light and dark values.
- Provider pattern: copy `features/wellness/provider.tsx` (`Owned` keyed by account id, tail-promise `persist`).
- Reminders: copy `features/clubs/reminder-platform.ts` with family `hisaab`.
- Tests: `mobile/tests/hisaab-*.test.ts`, run with `node --experimental-strip-types --test`.
- Touch targets 44 pt or more; every icon button has an `accessibilityLabel`.

## Workflow per task

1. Read the task in tasks.md and its spec sections.
2. Read the files you will change and the pattern file named in plan.md.
3. For logic: write or extend the test first, then the code.
4. Make the smallest change that meets the task's **Accept** check in implementation.md.
5. Run the gates.
6. Tick the box in implementation.md and add a one-line evidence note (test name, command output, or screenshot path).
7. For UI tasks, compare a screenshot with the mockup in light and dark mode and save it to `specs/mobile/021-hisaab/evidence/`.

## Do not

- Do not commit, push, or build a store release unless the user asks.
- Do not change shared components in a way that changes other screens without saying so.
- Do not remove the auto-generated `AGENTS.md` block at the repo root.
- Do not commit `backend/supabase/.temp/cli-latest` or any key file.
- Commit trailer, when asked to commit: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
