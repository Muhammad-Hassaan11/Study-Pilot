# Jarvis — Implementation Checklist

Tick a box only after its **Accept** check passes, and add a one-line evidence note. Numbers match [tasks.md](tasks.md). Rules are in [AGENTS.md](AGENTS.md).

**Status:** Phase 1 done; Phases 1–5 code done 2026-11-17 (device checks, browser run and deploy pending). SRS approved 2026-11-17 ([srs.md](srs.md)); D3 and D4 confirmed.

Gates: `npx tsc --noEmit` · `npx expo lint` (only the 2 known errors) · `npm test` · the backend tests when the backend changes.

## Phase 1
- [x] **1.1** Intents. *(2026-11-17: `features/jarvis/intents.ts`, 11 intents, local expense + spending-question routing, confirm text incl. profile old → new; `tests/jarvis.test.ts`.)* **Accept:** "300 chai, 150 rickshaw" routes locally to an expense of Rs 450 with no AI call; the confirm text matches the fixtures.
- [x] **1.2** `cleanIntent`. *(2026-11-17: `_shared/jarvis.ts` + draft, advice and meal validators; `backend/tests/jarvis.test.mjs` 9/9.)* **Accept:** bad dates, times and enums are dropped; a missing date returns a `question`; amounts are 1–1,000,000.
- [x] **1.3** The `jarvis-intent` action. *(2026-11-17: also `jarvis-draft`, `hisaab-advice`, `meal-estimate`; file parses. Not deployed — owner deploys.)* **Accept:** the function file parses; the backend tests pass.
- [x] **1.4** Workout schedule. *(2026-11-17: `wellness/reminders.ts`; also `wellness/calories.ts` (target + ~60 offline foods) and `hisaab/insights.ts` (offline answers). Mobile 259/259.)* **Accept:** Mon/Wed/Fri at 06:00 gives the right instants over 14 days in Asia/Karachi; nothing is scheduled when notifications are off.

## Phase 2
- [ ] **2.1** The sheet. **Accept:** typed text → confirm card → Save, Edit and Cancel all work (browser test).
- [x] **2.2** Save paths. *(2026-11-17: `features/jarvis/save.ts` — reminder/meeting/deadline → planner item (types Reminder/Task/guessed), course → courses save, expense → Hisaab (appended), workout → wellness setting, profile → `saveProfile` (name, university, timezone; programme/semester reported as not in the profile yet). Weekly class opens the class editor. Unit tests 262/262.)* **Accept:** each intent shows up in its feature after Save.
- [ ] **2.3** Personal reminders. **Accept:** scheduled locally; cancelled on delete or sign-out.

## Phase 3
- [ ] **3.1** Voice. **Accept:** on a device, a spoken sentence shows its transcript and confirm card.

## Phase 4
- [ ] **4.1–4.2** Notification. **Accept:** on a device the notification is ongoing, silent and has Speak and Type; a typed reply opens the confirm card; turning Jarvis off removes it.
- [ ] **4.3** Settings and card. **Accept:** off by default; the card shows once; Turn on asks for permission and then posts.
- [ ] **4.4** Device gate. **Accept:** screenshots are saved to `evidence/`. If the actions do not show, record the fallback here.

## Phase 5
- [ ] **5.1** Workout reminders UI. **Accept:** set a time, then a notification fires offline.
- [ ] **5.2** Browser test passes.
- [ ] **5.3** The user has deployed; the APK is installed.

## Notes and deviations log
- 2026-11-17 — Phase 4: `features/jarvis/notification.ts` (channel, category, sticky post, remove), `provider.tsx` (per-account pref, off by default, repost on resume, dismissed notice), `components.tsx` (Settings row, Overview card). Responses routed through `planner/schedule-platform.ts` `onOpen` (now passes `actionIdentifier`/`userText`).
- 2026-11-17 — Phase 5: Jarvis greets "Hi <name>, how can I help you?" aloud on open (user request), then listens in Speak mode. Workout reminders: own reconciler family `workout:<owner>:<date>` (limit 8) so the planner never cancels them; Wellness `WorkoutReminderCard` and `CalorieCard` (`plan-cards.tsx`). Browser test `tests/browser/jarvis.spec.cjs` written, not yet run.
- 2026-11-17 — Phase 3: `features/jarvis/voice.ts` (settings, male/female voice pick from device voice names, Urdu detection; tests). `/jarvis` gets Speak (30 s cap, existing `transcribe`), spoken replies via `expo-speech`, Voice Female/Male/Off, speed 0.8/1/1.2, and talk-back (follow-up questions listen again, max 3 turns). A missing gender voice shows a fallback note.
- 2026-11-17 — T2.3: personal reminders are planner items of type **Reminder** (at-due rule) instead of a separate `jarvis` list, so they sync and reuse the reminder scheduler. `/jarvis` sheet built (`src/app/jarvis.tsx`) with confirm, expense, answer, meal and draft stages; Overview quick action added. T2.1 browser test moves to T5.2.
- 2026-11-16 — `expo-notifications` (SDK 57) has `sticky` (Android `setOngoing`), `autoDismiss`, and category actions with `textInput`; responses carry `actionIdentifier` and `userText`. So no custom native module is planned. Category actions on Android local notifications are to be confirmed on a device (Phase 4 gate).
