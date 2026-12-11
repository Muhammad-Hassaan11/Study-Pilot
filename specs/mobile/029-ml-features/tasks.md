# 029 ML features: tasks (no new native packages)

These tasks implement [requirements.md](requirements.md).

**What this file covers:** phases that need no new native dependency:
- Phase 1: Hisaab suggestions
- Phase 5: estimates and smart reminder time
- Phase 6: mood insights (opt-in)
- REQ-ML-004: Smart suggestions toggles

**What it leaves out:**
- **Phase 3** (ML Kit offline scan) and **Phase 4** (activity recognition) need new native packages and a new APK build. They wait for the owner to approve the exact packages.
- **Phase 2** (training a TFLite model) runs only if Phase 1 accuracy on new accounts is below 80% (REQ-HC). It is deferred until there is data to measure that.

## Global constraints (apply to every task)

**Project setup**
- The app is in `mobile/`: Expo SDK 57, Expo Router, React Compiler on.

**Code rules**
- Avoid `useMemo` with complex dependency arrays. Never call `Date.now()` during render.
- Use only theme tokens through `useStudyTheme()` and the primitives in `components/ui.tsx`.
- Every control has an accessible label and a touch target of at least 44 pt.

**ML rules**
- **REQ-ML-001:** every ML output is a suggestion. Nothing is saved without the student's own action.
- **REQ-ML-002:** all processing happens on the device. Nothing is sent to a server. Journal text never leaves the device and is never stored in another form, except a weekly mood aggregate when the student has opted in.
- **REQ-ML-003:** any failure falls back to the previous behaviour silently, with no crash and no error box.
- **REQ-ML-006:** a prediction takes at most 50 ms and never runs inside the render path. Run it in an effect, or debounce it while typing.
- **REQ-ML-007:** prediction logic is pure TypeScript, so it can be tested in Node.

**Gates and git**
- `npx tsc --noEmit` is clean.
- `npx expo lint` shows only 2 known errors.
- `npm test` passes. The baseline is 321 tests.
- **Do NOT commit.**

## Task 1: Hisaab category suggestions (Phase 1, REQ-HC-001..005)

**The suggester**
- NEW `mobile/src/features/hisaab/suggest.ts`.
- `suggestCategory(title, amount, history, keywords) → {category, confidence} | null`.
- It matches normalised title tokens against the student's own past expenses, with a weighted match on the amount range.
- When there is no strong history match, it falls back to a starter keyword list. Reuse or extend `features/hisaab/keywords.ts`, and cover English and Roman Urdu, for example:
  - biryani, chai, khana → Food
  - rickshaw, careem, petrol → Transport
- Use the app's real category ids.
- It returns null when confidence is below 0.6.

**Learning from corrections**
- Each accepted or corrected suggestion is stored locally per account, in AsyncStorage under `kaivo.hisaab.suggest.v1.<owner>`.
- That store is used to improve the next match.

**UI**
- In the Hisaab add-expense form, find the real component and show a chip, "Food?", while the student types. Debounce it by about 150 ms.
- Tapping the chip sets the category.
- If nothing is tapped, nothing changes.

**Tests:** English and Roman Urdu keywords, a history match beating a keyword match, the threshold, and the corrections store parser.

## Task 2: Personal estimates (Phase 5, REQ-EST-001..003)

**Module**
- NEW `mobile/src/features/insights/` with pure functions and tests.

**Deadline effort estimate**
- Shown as "Usually takes you about N days". It is the median time from a deadline's creation to its completion, for past deadlines of the same kind and course, and needs at least 3 samples.
- Deadlines have no completion time today. Record `completedAt` in a local per-account side store (`kaivo.insights.done.v1.<owner>`), keyed by deadline id, whenever a deadline becomes done.
- Find where planner deadlines are marked done and hook in there, without changing the synced planner schema.
- Creation time comes from the deadline if it exists. If it does not, record it in the same side store when the deadline is first seen.
- Show the estimate on the deadline editor or detail screen, only when there are at least 3 samples.

**Smart reminder time**
- Log the local hour whenever a reminder notification is opened or tapped, keeping 30 days, in `kaivo.insights.opens.v1.<owner>`.
- Suggest the most common hour as "You usually check reminders around 8 PM".
- Show it as a suggestion only, in the notification settings screen. Never change any setting automatically.

## Task 3: Smart suggestions settings and mood insights (REQ-ML-004, Phase 6 REQ-MOOD-001..003)

**Smart suggestions settings**
- Settings gets a "Smart suggestions" section with one switch per feature:
  - Hisaab category suggestions: on by default
  - Deadline estimates: on
  - Reminder time tips: on
  - Mood insights: **off**
- Store the switches per account, in AsyncStorage under `kaivo.smart.v1.<owner>`.
- When a switch is off, that feature's ML code does not run at all.

**Mood insights**
- When it is on, Kaivo computes a weekly mood trend from journal entries on the device, using a small bundled lexicon. The lexicon covers English and Roman Urdu positive and negative words, and handles simple negation.
- It shows **only a weekly trend** (for example the last 6 weeks as bars or a line), never a per-entry score, with neutral wording and no medical terms.
- Place it on the Journal screen.
- Store only weekly aggregates, never text, in `kaivo.mood.v1.<owner>`.
- Turning it off deletes the stored aggregates.

**Tests:** the lexicon scoring, negation, and weekly aggregation.

## Task 4: Offline photo scan with ML Kit (Phase 3, REQ-OCR-001..004). Approved by owner on 2026-12-11.

**The package**
- Add `@react-native-ml-kit/text-recognition` with `npx expo install` (or npm, if expo install doesn't know the package).
- Confirm it works with Expo SDK 57 and the New Architecture. It may need a config plugin or prebuild.
- If it is incompatible, STOP and report back. Don't swap in another package without asking.

**Scanning**
- Timetable import and datesheet import first run on-device OCR (`features/timetable-import/`, `features/exams/import.ts`).
- A NEW pure parser turns the OCR text into the existing schemas, `parseExams` and the timetable schema.
- If fewer than 2 valid rows come back, or the student taps "Scan with AI", fall back to the existing `timetable-import` Edge Function, which stays unchanged.
- **Offline with no result:** show "Couldn't read this photo offline. Connect to the internet to scan with AI."

**Rules**
- Web keeps the current server path, through a platform split.
- Add tests for the text parser using fixture OCR text.
- Gate it behind the Smart suggestions switch "Offline photo scan", default on.

## Task 5: Activity auto-detect (Phase 4, REQ-ACT-001..003). Approved by owner on 2026-12-11.

**The native module**
- Write a small local Expo module in `mobile/modules/activity-recognition/` (Kotlin, Android only) using Google Play services Activity Recognition (Transition API).
- Add the `ACTIVITY_RECOGNITION` permission through the config plugin. Request it **only** when the student turns the feature on.
- iOS and web: the feature is unavailable and hidden.

**Suggesting a save**
- When a walking or running period ends, Kaivo shows a suggestion: "Looks like you walked 2.1 km. Save it?"
- The distance comes from GPS only if location recording was already running. Otherwise it shows the duration only.
- Nothing is saved without the student tapping Save.

**Rules**
- The pure logic (merging transitions into sessions) is tested in Node.
- Gate it behind the Smart suggestions switch "Activity auto-detect", **default off**.
- A new APK build is needed after `npx expo prebuild`.
