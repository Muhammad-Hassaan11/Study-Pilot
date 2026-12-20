# 033 Home screen widget: Kaivo · Deadlines (Android)

Approved design: `widget-g2-faint-options.png` (option Q1) and `widget-colours.png` (every state, light and dark).

## Requirements
- REQ-W-01 Look: fanned card stack. The top card shows the most urgent pending deadline: K tile + "Up next", the title large in the state colour, then "Course · when". Up to two cards behind, slightly rotated, tinted with the colours of the next deadlines. A faint Kaivo K (6%) in the card colour sits in the bottom-right corner. Dots show which of up to 5 cards is shown.
- REQ-W-02 States (light and dark, following the phone's dark mode): Late = red, stays first until done; today or tomorrow = orange; 2 to 4 days = amber; 5 days or more = green; nothing pending = green "All done · Nothing due. Tap to add one." Card text, title, faint K and dots take the state colour; the background is its light tint.
- REQ-W-03 Data: the signed-in account's pending deadlines (not done, with a due date, archived courses left out), late first then soonest. Days count in the study time zone; a date-only deadline is due at the end of its day; a datetime at 00:00 belongs to the day before (as `effectiveDay`).
- REQ-W-04 Taps: the bottom strip (dots, "Next ›") shows the next card, up to 5, then the first again (no swipe: unreliable in widgets). The card title opens `studypilot://deadline-editor?id=…`. "All done" opens `/deadlines`.
- REQ-W-05 Freshness: the widget redraws whenever the planner data changes in the app (add, edit, done, delete, sync) and when the app comes to the front. With no app open, the snapshot is re-read and colours and words recomputed from the current time on every update; Android's periodic update is 30 minutes (its minimum).
- REQ-W-06 Privacy: the snapshot holds only ids, titles, course names, due instants/dates and kind, for at most 5 deadlines. Sign-out or another account clears it; the widget then shows a neutral "Open Kaivo" card. Never another account's data.
- REQ-W-07 Picker: "Kaivo · Deadlines", a description, and a preview image cut from the approved design.
- REQ-W-08 Web and iOS: unchanged; the widget code does nothing there.

## Decisions
- Library: `react-native-android-widget` 0.26.1. Entry `mobile/index.ts` registers the task handler, then imports `expo-router/entry`.
- A widget does not keep a timer: between Android's 30-minute updates the colour can lag by up to 30 minutes.
