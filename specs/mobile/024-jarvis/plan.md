# Jarvis — Implementation Plan

Read with [spec.md](spec.md). Paths are relative to `mobile/` unless they start with `backend/`.

## 1. Architecture

```
features/jarvis/
  intents.ts          (pure) intent types, routeLocal(text) using the Hisaab parser, toConfirm(intent) card data
  notification.ts     post / remove the sticky "Jarvis" notification; category + channel setup (expo-notifications)
  provider.tsx        on/off setting per account, posts on start, listens for speak/type responses, handoff
  save.ts             one function per intent that calls the feature's own save path
features/wellness/
  reminders.ts        (new) workout reminder schedule (pure) + platform scheduler, reusing planner's reconciler
app/
  jarvis.tsx          the sheet: record → transcript → confirm card → save / edit / cancel
  settings.tsx        + Jarvis row (switch, explanation)
backend/supabase/functions/
  mobile-ai-planner/index.ts   + action 'jarvis-intent' (schema, validation)
  _shared/jarvis.ts            (pure) schema, cleanIntent()
```

## 2. Notification (FR-001, FR-002)

- On setup:
  - `setNotificationChannelAsync('jarvis', { name: 'Jarvis', importance: LOW, sound: null, showBadge: false })`;
  - `setNotificationCategoryAsync('jarvis', [{ identifier: 'speak', buttonTitle: '🎤 Speak', options: { opensAppToForeground: true } }, { identifier: 'type', buttonTitle: '⌨ Type', textInput: { placeholder: 'e.g. 300 chai', submitButtonTitle: 'Send' }, options: { opensAppToForeground: true } }])`.
- Post with `scheduleNotificationAsync({ identifier: 'jarvis', content: { title: 'Jarvis', body: 'Tap Speak or Type to add something', sticky: true, autoDismiss: false, categoryIdentifier: 'jarvis', data: { owner, target: 'jarvis' } }, trigger: { channelId: 'jarvis' } })`. A fixed identifier means posting again replaces it.
- Remove it with `dismissNotificationAsync('jarvis')` when Jarvis is turned off, on sign-out or on an account switch.
- Responses: extend the existing `onOpen` listener in `planner/schedule-platform.ts` (one listener for the whole app). For `target === 'jarvis'`, read `actionIdentifier` and `userText`, store the text in memory (handoff), and `router.push('/jarvis', { mode })`.
- Verify on a device: Android shows category actions on local notifications (the docs mark `categoryIdentifier` as iOS in the type comment). If the actions do not appear, fall back to a tap that opens `/jarvis`, plus a short native change, recorded in implementation.md.

## 3. Understanding the sentence (FR-003)

- **Local first:** `parseLine` from `features/hisaab/parser.ts`. If every segment has an amount and a known category, treat it as an expense (works offline).
- **Otherwise:** `aiRequest({action:'jarvis-intent', id, text, now, timezone})`. The schema is:
  `{ intent: 'reminder'|'class'|'deadline'|'expense'|'workout'|'unknown', title, date, time, repeat: 'none'|'daily'|'weekly', days: number[], amount, category, question }`.
- The server re-checks dates (YYYY-MM-DD), times (HH:MM), ranges and enums, and returns `question` when something required is missing.
- **Voice:** reuse `features/ai/audio-files.ts` recording and the existing `transcribe` action.

## 4. Saving (FR-004)

| Intent | Save path |
|---|---|
| class / deadline | build the same `PlannerChange` the AI Planner builds and apply it through the planner provider |
| expense | Hisaab provider: add to today's report items (or open `/hisaab-report` prefilled) |
| reminder | new `personal` reminder list reconciled like the planner reminders (family `jarvis`) |
| workout | wellness reminder settings (time and days) and schedule (§5) |

## 5. Workout reminders (FR-006)

- Pure schedule: `workoutReminders(settings, now, zone, days=14)` → `ScheduledReminder[]`.
- Platform: the planner reconciler (`createReminderReconciler`) with id prefix `workout:`, mounted next to `PlannerReminderScheduler`, and following the global notification preference.
- Wellness UI: a "Remind me" row (time, days) in the Wellness overview.

## 6. Settings and first-run card (D3)

- The preference is kept per account in AsyncStorage (`studypilot.jarvis.v1.{owner}`), default off.
- The Overview card appears once: "Turn on Jarvis in your notification bar?" with **Turn on** (asks for notification permission if needed, then posts) and **Not now**.

## 7. Testing

- **Unit:**
  - `jarvis-intents.test.ts`: local expense routing, confirm card text, handoff;
  - `workout-reminders.test.ts`: schedule, days and the 14-day window;
  - backend `jarvis.test.mjs`: `cleanIntent` dates, enums and the question path.
- **Browser:** `/jarvis` with the AI mocked: type a sentence → confirm card → save → the item appears in the planner, Hisaab or wellness.
- **Device:** notification buttons, typed reply, the voice path, an offline expense, and a workout reminder firing.

## 8. Phases

1. Pure logic and the backend action (intents, `cleanIntent`, workout schedule) with tests.
2. The `/jarvis` sheet with typed text and the confirm and save paths.
3. Voice in the sheet.
4. The notification (channel, category, sticky post, response routing) and settings, plus the first-run card.
5. Workout reminders UI, then device checks and the APK. The user deploys `mobile-ai-planner`.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Android hides category actions for local notifications | Device check in Phase 4 first; fallback to tap-to-open |
| The student swipes away the ongoing notification (Android 14+) | Post it again when the app opens; one-time notice |
| AI misreads a time | The confirm card is always shown; Edit opens the normal editor |
| Battery or annoyance | Low-importance silent channel; off by default |
