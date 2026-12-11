# AGENTS.md — Jarvis

Read this file first, then [srs.md](srs.md) (the requirements baseline), [spec.md](spec.md), [plan.md](plan.md), [tasks.md](tasks.md) and [implementation.md](implementation.md). Also read the AI Planner (`src/app/ai-planner.tsx`, `src/features/ai/`), the Hisaab parser, and `src/features/planner/reminder-*`.

## Mission
Give students one assistant in the Android notification bar: Speak or Type a sentence, check what Jarvis understood, and save it as a class, deadline, reminder, expense or workout reminder.

## Hard constraints
- **Expo SDK 57.** Read the versioned docs before using `expo-notifications` or `expo-audio` APIs. Install packages with `npx expo install` only. Prefer `expo-notifications` (sticky, categories) over any new native module.
- **Confirm before save.** Jarvis never saves, sends or deletes anything without the confirm card.
- **No screen reading or always-listening microphone** (spec D1).
- **Backend:** the user deploys `mobile-ai-planner`. Never deploy, push or set secrets yourself.
- **Pure logic first:** `intents.ts`, `_shared/jarvis.ts` and the workout schedule have no React or Expo imports, and are tested with `node --test`.
- **Gates:** run tsc, lint (the 2 known errors only), `npm test`, and the backend tests before "done".
- **Device:** ask the user before tapping or typing on their phone through adb.

## Guardrails
1. Jarvis is off until the student turns it on; regular reminders stay on by default.
2. Only the student's sentence goes to AI. No other data, and nothing in logs.
3. Notifications never show amounts or private notes.
4. Every reminder is a local notification and follows the global notification setting.
5. Reuse each feature's own save path, so validation, sync and activity history stay correct.
6. Colour is never the only signal; every button has a label.

## Do not
- Commit, push or deploy unless asked. When committing, use the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Edit `android/` by hand unless prebuild cannot run, and record it if you do.
- Commit keys, `.env` files or `backend/supabase/.temp/cli-latest`.
