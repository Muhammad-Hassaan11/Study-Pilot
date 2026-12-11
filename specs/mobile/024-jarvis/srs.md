# StudyPilot — Jarvis and AI Assistant: Software Requirements Specification (SRS)

**Version:** 1.0 · **Date:** 2026-11-17 · **Status:** Approved for build
**Related:** [spec.md](spec.md) (product spec), [plan.md](plan.md), [tasks.md](tasks.md), [implementation.md](implementation.md)

---

## 1. Introduction

### 1.1 Purpose
This SRS defines the requirements for **Jarvis**, StudyPilot's assistant. Jarvis lives in the Android notification bar and in the app. It extends the existing AI Planner so a student can manage classes, courses, profile, Hisaab (spending), wellness (calories, workouts) and formal message drafts by typing or speaking. It also covers making more of the app work offline.

### 1.2 Scope
In scope:
- the Jarvis surfaces: the sticky notification, the `/jarvis` sheet and the iOS quick action;
- intent understanding (local first, then AI);
- the save paths into existing features;
- profile edits through AI;
- formal message drafts, which are copy or share only and never sent by the app;
- Hisaab AI insights;
- a wellness calorie target and meal estimates;
- workout reminders;
- turn-based voice replies with a male or female voice;
- offline behaviour.

Out of scope (v1):
- screen reading;
- a wake word or always-listening microphone;
- live speech-to-speech conversation (deferred, §9);
- sending messages on the student's behalf;
- medical advice.

### 1.3 Definitions
| Term | Meaning |
|---|---|
| Intent | One action Jarvis understood from a sentence (e.g. `expense`, `class`). |
| Confirm card | The screen that shows what will be saved before anything is saved. |
| Local route | Understanding a sentence on the device without AI (e.g. the Hisaab parser). |
| Save path | The feature's existing function that validates, stores and syncs an item. |
| TTS | Text-to-speech (`expo-speech`). |
| STT | Speech-to-text (the existing `transcribe` action). |

### 1.4 References
- `src/features/ai/` and `mobile-ai-planner`: the AI Planner and its Groq JSON-schema pattern.
- `src/features/hisaab/parser.ts`: the one-line expense parser.
- `src/features/planner/reminder-*`: the reminder schedule and reconciler.
- The Expo SDK 57 docs for `expo-notifications` and `expo-speech`.

## 2. Overall description

### 2.1 Product perspective
Jarvis is a layer over existing features. It owns no data except:
- personal reminders;
- workout reminder settings;
- the calorie profile;
- the Jarvis and voice preferences.

Everything else is saved through each feature's own save path.

### 2.2 Users
- **Students:** the primary users. They speak Roman Urdu or English, often mixed.
- **Young professionals:** they mainly use Career and Hisaab.

### 2.3 Operating environment
- Android 8 and later is the main target.
- iOS 16 and later gets the quick action, and has no sticky notification.
- The web build gets the `/jarvis` sheet only.
- Expo SDK 57, React Native 0.86, and Supabase Edge Functions on Deno with Groq.

### 2.4 Constraints
- No new native module unless the device check in Phase 4 fails.
- The developer never deploys or sets secrets; the owner deploys.
- Every AI request counts toward the existing limit of 60 requests a day.
- Play Store policy: no accessibility-service screen reading, and a foreground notification must be user-enabled.

### 2.5 Assumptions
- The student has granted notification permission for the sticky notification.
- The device has at least one installed TTS voice. If male or female voices are missing, the default voice is used.

## 3. Functional requirements

Priority: **M** = must (v1), **S** = should (v1 if time allows), **L** = later.

### 3.1 Jarvis surfaces
| ID | Requirement | P |
|---|---|---|
| FR-J1 | An ongoing, silent, low-importance notification "Jarvis" with the **🎤 Speak** and **⌨ Type** actions (channel `jarvis`, category `jarvis`). | M |
| FR-J2 | **Speak** opens `/jarvis?mode=voice` and starts recording. **Type** sends `userText` through an in-memory handoff, never the URL. A plain tap opens `/jarvis`. | M |
| FR-J3 | Jarvis is **off by default**. A one-time Overview card offers "Turn on Jarvis". Settings has an on/off switch (D3, confirmed). | M |
| FR-J4 | The notification is removed when Jarvis is turned off, on sign-out and on an account switch. It is posted again when the app opens if it was swiped away. | M |
| FR-J5 | iOS gets a home-screen quick action, "Ask Jarvis". | S |
| FR-J6 | An in-app entry: a Jarvis button on Overview and in the AI Planner. | M |

### 3.2 Understanding
| ID | Requirement | P |
|---|---|---|
| FR-U1 | Local route first: an expense line with an amount and a known category skips AI and works offline. | M |
| FR-U2 | Otherwise, the `jarvis-intent` AI action returns exactly one intent from §3.3, plus its fields, or one follow-up `question`. | M |
| FR-U3 | The server validates the result: dates are `YYYY-MM-DD`, times are `HH:MM`, enums are known, amounts are 1–1,000,000 and text is at most 2,000 characters. Invalid fields are dropped, and a missing required field becomes a `question`. | M |
| FR-U4 | A sentence with two intents: the first is handled, and Jarvis says "Add the rest next." | M |
| FR-U5 | Roman Urdu, Urdu script and English are all understood. | M |

### 3.3 Intents and save paths
| ID | Intent | Example | Save path | P |
|---|---|---|---|---|
| FR-I1 | `reminder` | "Ammi ko call 7 baje" | Personal reminder (local notification, family `jarvis`) | M |
| FR-I2 | `class` | "Kal 10 baje DBMS class" | Planner change (the same as the AI Planner) | M |
| FR-I3 | `deadline` | "Assignment Friday 5pm" | Planner deadline, with the default reminders | M |
| FR-I4 | `course` | "Add course Data Structures, 3 credit" | Courses save path | M |
| FR-I5 | `expense` | "300 chai, 150 rickshaw" | Hisaab report items | M |
| FR-I6 | `workout` | "Gym roz 6 baje" | Workout reminder settings (D4, confirmed) | M |
| FR-I7 | `profile` | "Mera semester 5 kar do" | Profile save path (see §3.4) | M |
| FR-I8 | `draft` | "Teacher ko leave ki application likho" | Draft screen (see §3.5); **nothing is saved or sent** | M |
| FR-I9 | `hisaab-ask` | "Is mahine sabse zyada kahan kharch hua?" | Answer card (see §3.6) | M |
| FR-I10 | `meal` | "2 roti, daal, 1 chai" | Calorie estimate, then optionally added to today's log (§3.7) | S |
| FR-I11 | `unknown` | — | The help reply with examples | M |

### 3.4 Profile edits through AI
| ID | Requirement | P |
|---|---|---|
| FR-P1 | Editable fields: display name, university, degree or programme, semester, and the timezone. Email, the Google account and the photo cannot be changed through AI. | M |
| FR-P2 | The confirm card shows each field as **old → new**. Saving uses the existing profile save path (`save_student_profile`). | M |
| FR-P3 | The AI Planner schema gets the same `profile` change, so the in-app chatbot can also do it. | M |

### 3.5 Formal message drafts
| ID | Requirement | P |
|---|---|---|
| FR-D1 | The input is the purpose, the recipient type (teacher, HOD, employer, other), the language (English or Urdu) and the tone (formal by default). | M |
| FR-D2 | The output is a subject line and a body, shown in an editable text box. | M |
| FR-D3 | The actions are **Copy**, **Share** (the system share sheet) and **Regenerate**. **The app never sends a message, and never opens a send action with a recipient filled in.** | M |
| FR-D4 | Drafts are not stored on the server. The last 5 drafts are kept on the device only (private storage). | S |
| FR-D5 | AI receives only what the student typed. No profile data is added unless the student includes it, for example "mera naam add karo". | M |

### 3.6 Hisaab AI
| ID | Requirement | P |
|---|---|---|
| FR-H1 | The student can ask about their spending: the top categories, a comparison with last month, and "how much on X". | M |
| FR-H2 | Questions are answered **on the device** from local totals whenever possible, which works offline. Only free-form advice ("budget kaise banaun?") goes to AI. | M |
| FR-H3 | When AI is used, it receives category totals for the selected period only: no notes, no item names, no dates of single items. | M |
| FR-H4 | A suggested monthly budget for each category, which the student can accept or edit. | S |

### 3.7 Wellness calories
| ID | Requirement | P |
|---|---|---|
| FR-W1 | A calorie profile: age, sex, height, weight, activity level and goal (lose, keep or gain). It is stored locally. | M |
| FR-W2 | The daily target is computed on the device (Mifflin–St Jeor × activity factor, ±500 kcal for the goal, never below 1,200 kcal). This works offline. | M |
| FR-W3 | Meal estimates: a list of foods goes to AI, and AI returns the items with their kcal and a total. The student can edit them, then add them to today's log. | S |
| FR-W4 | A local list of common Pakistani foods (roti, daal, chawal, chai and others, about 60) gives offline estimates before AI is called. | S |
| FR-W5 | A visible note: "Estimates only — not medical advice." Targets are not shown for anyone under 16, who gets a general message instead. | M |

### 3.8 Workout reminders
| ID | Requirement | P |
|---|---|---|
| FR-R1 | The student sets a time and the days in Wellness or through Jarvis. Reminders are scheduled 14 days ahead and topped up when the app opens. | M |
| FR-R2 | They are local notifications, they fire offline, and they follow the global notification setting. | M |

### 3.9 Voice
| ID | Requirement | P |
|---|---|---|
| FR-V1 | Input: record, then transcribe with the existing `transcribe` action, then show the transcript. | M |
| FR-V2 | Output: Jarvis **speaks** its confirm text and answers with `expo-speech`. | M |
| FR-V3 | A voice setting: **Female** (default), **Male** or **Off**. The voice is picked from the device's installed voices by gender or name, with a fallback to the default voice and a note. | M |
| FR-V4 | Speed: 0.8×, 1× or 1.2×. The language follows the reply: English, or Urdu when a `ur` voice exists. | S |
| FR-V5 | **Conversation mode (turn-based):** after Jarvis speaks, it listens again automatically for up to 3 turns. A **Stop** button is always visible. | S |
| FR-V6 | Live speech-to-speech conversation (streaming, interruptible). | L (§9) |

### 3.10 Offline
| ID | Requirement | P |
|---|---|---|
| FR-O1 | Wellness, Hisaab, CV, reminders, the calorie target and local Hisaab answers work with no internet. | M |
| FR-O2 | Planner, Courses, Career, Notes and Journal save locally and sync when the device is back online (the current behaviour is kept). | M |
| FR-O3 | An AI-only request made offline shows "Jarvis needs internet for this. Your text is kept." The text is queued in the sheet with a **Try again** button. It is never sent automatically. | M |
| FR-O4 | TTS works offline when the device voice is installed. STT needs the internet. | M |

## 4. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-1 | Performance | From the notification tap to the sheet being ready: ≤ 1.5 s when the app is warm and ≤ 3 s cold. An AI intent reply arrives in ≤ 4 s at p90. A local route takes ≤ 100 ms. |
| NFR-2 | Performance | The app opens to the workspace in ≤ 3 s offline (the current target is kept). |
| NFR-3 | Privacy | Only the sentence goes to AI, plus category totals for a Hisaab AI request. Nothing is written to server logs. Notifications never show amounts, notes or draft text. |
| NFR-4 | Safety | Nothing is saved, sent or deleted without the confirm card. Jarvis cannot delete anything. |
| NFR-5 | Reliability | Every save path is idempotent: the operation id is reused on retry. |
| NFR-6 | Battery | The notification channel is low-importance and silent. No background service, no polling and no always-on microphone. |
| NFR-7 | Accessibility | Every button has a label, and colour is never the only signal. The confirm text can be read by TTS and by screen readers. |
| NFR-8 | Cost | A soft limit of 60 AI requests a day per student. TTS costs nothing (on the device). |
| NFR-9 | Localisation | The UI is in English. Jarvis replies in the student's language (Roman Urdu or English). |
| NFR-10 | Maintainability | Pure logic (intents, `cleanIntent`, the calorie formula, the workout schedule and the Hisaab local answers) has no React or Expo imports and is unit-tested. |

## 5. External interfaces

### 5.1 The `jarvis-intent` action (in `mobile-ai-planner`)
Request:
```json
{ "action": "jarvis-intent", "id": "uuid", "text": "...", "now": "ISO", "timezone": "Asia/Karachi" }
```
Response, validated against the JSON schema:
```json
{ "intent": "reminder|class|deadline|course|expense|workout|profile|draft|hisaab-ask|meal|unknown",
  "title": "", "date": "YYYY-MM-DD", "time": "HH:MM", "repeat": "none|daily|weekly", "days": [1,3,5],
  "amount": 0, "category": "", "fields": { "semester": "5" },
  "draft": { "recipient": "teacher", "language": "en", "purpose": "" },
  "question": "" }
```

### 5.2 Additional actions
- `jarvis-draft {purpose, recipient, language, tone}` returns `{subject, body}`.
- `hisaab-advice {question, totals: {category: amount}, period}` returns `{answer}`.
- `meal-estimate {text}` returns `{items: [{name, qty, kcal}], total}`.

### 5.3 Device APIs
- `expo-notifications`: channel, category, sticky and response listener.
- `expo-speech`: `speak` and `getAvailableVoicesAsync`.
- `expo-audio`: recording.
- The share sheet and the clipboard.

## 6. Data

| Data | Where | Synced |
|---|---|---|
| Jarvis on/off, voice and speed | AsyncStorage `studypilot.jarvis.v1.{owner}` | No |
| Personal reminders | Private storage | No |
| Workout reminder settings | Wellness private storage | No |
| Calorie profile and daily log | Wellness private storage | No |
| Recent drafts (5) | Private storage | No |
| Profile, planner and courses | The existing tables | Yes (unchanged) |

## 7. Acceptance criteria

1. Notification **Type** "300 chai" in airplane mode → confirm card → Save → the expense is in Hisaab.
2. **Speak** "kal 10 baje meeting" → Jarvis says the confirm text in the chosen voice → Save → the class appears and its reminder fires.
3. "Mera semester 5 kar do" → the card shows the semester as 4 → 5 → Save → Profile shows 5.
4. "Teacher ko leave ki application, kal bimar hoon" → a draft with Copy and Share → no network request sends a message anywhere.
5. "Is mahine sabse zyada kahan kharch hua?" offline → a correct answer from local totals.
6. Calorie profile 22 / male / 175 cm / 70 kg / moderate / lose → the target matches the formula, offline.
7. Workout Mon/Wed/Fri at 06:00 → fires offline on those days.
8. Switching the voice between Female and Male changes the spoken voice. A device without a male voice shows a fallback note.
9. Turning Jarvis off removes the notification for good.
10. Gates: `npx tsc --noEmit`, `npx expo lint` (only the 2 known errors), `npm test`, backend tests and the `/jarvis` browser test.

## 8. Decisions

| # | Decision | Status |
|---|---|---|
| D1 | Voice and type only; no screen reading | Agreed 2026-11-16 |
| D2 | `expo-notifications`; no custom native module | Agreed |
| D3 | Jarvis off by default with an invitation card | **Confirmed 2026-11-17** |
| D4 | Workout reminders are part of this feature | **Confirmed 2026-11-17** |
| D6 | Message drafts are copy or share only; the app never sends | Confirmed 2026-11-17 |
| D7 | Voice v1 is turn-based TTS with male and female device voices; live realtime voice comes later | Confirmed 2026-11-17 |
| D5 | Paid or free | Open |

## 9. Future (L)
- **Live voice conversation:** streaming speech-to-speech that can be interrupted, through a realtime voice API or a WebRTC service. It costs about Rs 15–40 a minute and needs a server-side session token. It should be tied to the subscription.
- A wake word, a widget, and a Wear OS tile.
- A boot receiver so the notification returns after a restart without opening the app.

## 10. Build phases (updated)
1. **Logic and backend:** intents (all 11), `cleanIntent`, the new actions, the calorie formula, the Hisaab local answers and the workout schedule, all with tests.
2. **The `/jarvis` sheet:** typed input, the confirm card and every save path, including profile, the draft screen, the Hisaab answer and the meal estimate.
3. **Voice:** STT input, TTS output, the voice settings and conversation mode.
4. **Notification and settings:** the notification, the first-run card and the device gate.
5. **Wellness UI:** the calorie profile, the target, the log and the workout reminders. Then the browser test, the APK and the owner's deploy.
