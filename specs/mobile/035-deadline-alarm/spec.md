# 035 Deadline alarm

When a pending deadline's due time comes, the phone rings like an alarm and keeps ringing until the student taps Stop or Snooze 10 min on the notification, or acts on the alarm screen. Android only.

## Rules
- Rings: pending deadlines with a due time (`dueKind` datetime), at that time. Date-only and undated deadlines do not ring; their normal reminders stay as they are.
- At most the next 30 alarms are scheduled; more are added when the app opens again.
- Switch in Settings → Notifications: "Ring at deadline time · Rings until you stop it". On by default, stored on the device. Needs the existing notification permission (no second prompt).
- Done, deleted, time changed, switch off, permission off, sign-out or another account: alarms are cancelled or rescheduled.
- Lock screen shows "Kaivo · A deadline is due"; the title shows only when unlocked.

## Alarm screen (design K4, owner-approved)
- Tapping the ringing notification opens `studypilot://alarm?id=…` (`app/alarm.tsx`, protected like other deadline routes). The notification no longer auto-cancels: it rings until Stop, Snooze or Mark done, from the notification or the screen.
- Laid out like an incoming call: blue gradient (#1B4556 → #0B1F29), "Kaivo · Deadline", the title large, "Course · Due now"; the K avatar in the state colour (due or late red #D2452B) with two slow pulsing rings (still under Reduce Motion).
- Snooze 10 min (translucent) and Mark done (green #237760) round buttons; below, Slide to stop: the knob must reach the end, an early release springs back. TalkBack: the bar is a "Stop alarm" button.
- Slide to stop → stop; Snooze → snooze 10 min; Mark done → planner `complete`, then stop. A failed save still stops the sound and shows the normal error. Then back, or /overview if nothing is behind.
- Deadline gone or already done: the title kept when it started ringing, or "Deadline", and only Slide to stop.
- Signed out: the route is guarded; Stop/Snooze on the notification still work (and sign-out cancels everything).
- Every sync also passes the deadlines that may still ring (pending, switch on). A showing alarm or a snooze for any other deadline (done, deleted, switch off) is silenced.

## How
- `modules/alarm` (local Expo module): channel "Deadline alarms" (high importance, alarm audio usage, vibration), insistent notification (`FLAG_INSISTENT`, `CATEGORY_ALARM`, `VISIBILITY_PRIVATE` + public version), Stop/Snooze receiver, `stop`/`snooze`/`ringingTitle` for the screen, a ringing list (id → title) in its own SharedPreferences, boot receiver (`BOOT_COMPLETED`, `MY_PACKAGE_REPLACED`, exact-alarm permission change). Alarms are kept in the module's SharedPreferences.
- Exact time via `setAlarmClock` when `canScheduleExactAlarms()`; otherwise `setAndAllowWhileIdle` (may be late). The student is told once and Settings shows a row that opens the "Alarms & reminders" setting.
- `features/planner/alarms.ts` (pure) decides the list; `alarm-platform.ts` syncs it; wired in `reminder-provider.tsx`.

## Play Store notes
- Declares `SCHEDULE_EXACT_ALARM` (user-granted, allowed). Never `USE_EXACT_ALARM` (restricted to alarm/calendar apps).
- No `USE_FULL_SCREEN_INTENT` and no full-screen activity: restricted by Play; the insistent notification is enough.
- `RECEIVE_BOOT_COMPLETED`, `POST_NOTIFICATIONS`, `VIBRATE` are normal declarations.

- **Do Not Disturb:** the alarm does not ring in Do Not Disturb unless the student allows Kaivo alarms there; the app cannot do this itself.
