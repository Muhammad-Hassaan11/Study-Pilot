# StudyPilot — Jarvis (assistant in the notification bar)

**Created:** 2026-11-16
**Status:** Specified; not implemented.
**Builds on:**
- the AI Planner (`app/ai-planner.tsx`, `features/ai/`, `mobile-ai-planner`), which already handles typed and spoken instructions and voice transcription;
- Hisaab's one-line parser (`features/hisaab/parser.ts`);
- Wellness, Planner and the default reminders (2026-11-16).

## 1. Purpose

Students and professionals keep separate apps for classes, deadlines, workouts and spending. Jarvis puts one assistant in the Android notification bar. From any app they tap **Speak** or **Type**, say one sentence ("meeting kal 10 baje", "aaj 300 chai par kharch", "gym 6 baje yaad dilana"), check what Jarvis understood, and save it to the right place in StudyPilot.

## 2. Goals

- From the notification bar to a saved item in under 15 seconds.
- One sentence can create a class reminder, a deadline, a personal reminder, a Hisaab expense or a workout reminder.
- Nothing is saved without the student confirming it.
- Every reminder created works offline, because it is a local notification.

## 3. Non-goals (v1)

- Reading or describing the student's screen or other apps. This raises Play Store policy and privacy risk, and is not possible on iOS. It may be reconsidered after launch.
- Always-listening or wake-word voice ("Hey Jarvis").
- A persistent notification on iOS. iOS does not allow it; iOS gets a home-screen quick action instead (§6.4).
- Jarvis acting on its own (sending messages, deleting items).

## 4. User journeys

1. **Speak:** notification bar → **🎤 Speak** → the Jarvis sheet opens and starts recording → the student speaks → the sheet shows "I'll add: Meeting · tomorrow 10:00 · reminder 15 min before" → **Save** → done. The app returns to the background if it was opened from the notification.
2. **Type, without opening the app:** **⌨ Type** → a reply box in the notification → "300 chai" → send → the app opens on the confirm sheet with that text already read.
3. **Not sure:** "next week presentation" → Jarvis asks one question: "Which day?", with day chips → Save.
4. **Turn off:** Settings → Jarvis → off. The notification disappears and stays off.

## 5. What Jarvis can do (v1)

| Intent | Example | Saved to |
|---|---|---|
| Reminder (personal) | "Ammi ko call 7 baje" | Personal reminder (local notification) |
| Class or meeting | "Kal 10 baje meeting" | Planner (existing AI Planner action) |
| Deadline | "Assignment Friday 5pm" | Deadlines (existing AI Planner action), with the default reminders |
| Expense | "Aaj 300 chai, 150 rickshaw" | Hisaab, through the existing parser (it works offline) |
| Workout reminder | "Gym roz 6 baje" | Wellness workout reminder (new, §7.5) |

Anything else gets the reply "I can add reminders, classes, deadlines, expenses and workouts. Try: …".

## 6. Screens and surfaces

### 6.1 The Jarvis notification (Android)
- **Title:** "Jarvis". **Text:** "Tap Speak or Type to add something".
- **Buttons:** **🎤 Speak** (opens the app) and **⌨ Type** (a text reply in the notification).
- It is ongoing (`sticky`), silent and low priority, so it never makes a sound. It has its own channel, "Jarvis", which the student can also hide in Android settings.
- It is posted when the app starts and when the setting is turned on, and removed when it is turned off or on sign-out.

### 6.2 The Jarvis sheet (`/jarvis`)
- A compact screen with a large microphone button, a live "Listening…" state, the transcript, then the **confirm card**: an icon, what will be saved, where it goes, and its time and reminder.
- **Buttons:** **Save**, **Edit** (opens the usual editor for that item, prefilled) and **Cancel**.
- **Offline:** voice needs the internet. Typed text that is an expense works offline (Hisaab parser). Other typed text says "Jarvis needs internet for this. Your text is kept." and offers to try again.

### 6.3 Settings
Settings → **Jarvis** has:
- the on/off switch (default **off** the first time, with a one-time card on Overview: "Turn on Jarvis in your notification bar?");
- a short explanation of what is sent to AI.

### 6.4 iOS
A home-screen quick action, "Ask Jarvis", that opens `/jarvis`. There is no persistent notification.

## 7. Functional requirements

- **FR-001** The notification uses `expo-notifications` with `sticky: true`, `autoDismiss: false`, the category `jarvis` (actions `speak`, which opens the app, and `type`, a text input) and the Android channel `jarvis` at low importance. No new native module is needed.
- **FR-002** A response with action `speak` opens `/jarvis?mode=voice`. Action `type` with `userText` opens `/jarvis?text=…` through an in-memory handoff, not the URL, so the text never sits in a link. A plain tap opens `/jarvis`.
- **FR-003** Jarvis classifies the text with a new AI action, `jarvis-intent`. It returns one intent from §5 plus its fields, or a single follow-up question, using the existing JSON-schema and Groq pattern. Expenses that the local Hisaab parser reads with high confidence skip AI.
- **FR-004** The confirm card always appears before saving. Saving uses each feature's own save path: planner change, Hisaab report or expense, wellness reminder, or personal reminder.
- **FR-005** Every created reminder is a local notification and follows the global notification setting.
- **FR-006** **Workout reminders (new):**
  - the student sets a time and the days in Wellness, or through Jarvis;
  - they are scheduled for 14 days ahead and kept topped up when the app opens;
  - they show the default title "Workout time".
- **FR-007** **Privacy:**
  - only the sentence is sent to AI, never other app data or the screen;
  - notifications never show amounts;
  - Jarvis is off until the student turns it on.
- **FR-008** If notification permission is denied, the setting explains how to allow it and stays off.
- **FR-009** Jarvis requests are limited to 60 a day per student (the existing AI limit applies).

## 8. Edge cases

- Android 14 and later let the student swipe away even ongoing notifications from some apps. Jarvis posts it again the next time the app opens and shows "Jarvis was dismissed. Keep it?" once.
- The phone restarts: the notification comes back the next time the app opens. Showing it after boot without opening the app would need a native boot receiver, which is out of scope for v1.
- Two intents in one sentence ("meeting 10 baje aur 300 chai"): Jarvis handles the first and says "Add the rest next".
- Another account signs in: the notification is removed and posted again only if that account has Jarvis on.

## 9. Decisions

| # | Decision | Status |
|---|---|---|
| D1 | Voice and type assistant only; no screen reading in v1 | Agreed 2026-11-16 |
| D2 | Use `expo-notifications` (sticky, category actions); no custom native module | Recommended |
| D3 | Jarvis is off by default with an invitation card; regular reminders stay on by default | **Confirmed 2026-11-17** |
| D4 | Workout reminders are built as part of this feature | **Confirmed 2026-11-17** |
| D5 | Paid or free (subscription) | Open; decided with the subscription work |

## 10. Success criteria

- On a real Android phone: Speak → "kal 10 baje meeting" → Save creates the class and its reminder fires.
- Type "300 chai" from the notification saves a Hisaab expense with no internet.
- A workout reminder fires offline at the chosen time.
- Turning Jarvis off removes the notification and it does not return.
- Gates: `npx tsc --noEmit`, `npx expo lint` (the 2 known errors only), `npm test`, backend tests for `jarvis-intent`, and the browser test of `/jarvis`.
