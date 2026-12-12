# 033 Reminders: asking for permission, and the notification icon

Status: picture [reminder-permission.png](reminder-permission.png) approved by the owner on 2026-12-12. Not started; it comes after 031 and 032.

## Why

Today Kaivo asks for notification permission as soon as the app is ready, without saying why (`features/rooms/notifications.tsx`, the effect that calls `platform.enable()` when the status is `undetermined`). People who do not understand the question say no. After that the phone stops showing the question, and class and deadline reminders never arrive.

## Requirements

**Asking (screen 1)**
- **REQ-REM-001** Kaivo never shows the phone's permission question without showing its own screen first. Remove the automatic request at startup.
- **REQ-REM-002** The screen appears at the first moment a reminder is useful: after the user saves a first class or deadline with a reminder, imports a timetable, or turns on a workout, Hisaab, club or room reminder. It never appears on first launch.
- **REQ-REM-003** "Turn on reminders" opens the phone's own question. "Not now" closes the screen and loses nothing: the class or deadline is already saved.
- **REQ-REM-004** After "Not now", do not show the screen by itself again for 14 days, and not more than 3 times in total. The user can still open it from Settings or from the notice in screen 3.
- **REQ-REM-005** The example notification shows the text Kaivo really sends. Today that is "Kaivo reminder · Open Kaivo to view your current reminders.", which keeps private details off the lock screen. If that text changes, the picture changes with it.

**Blocked (screen 2)**
- **REQ-REM-010** When the phone no longer allows asking (`canAskAgain` is false), show how to allow it, with "Open settings", which opens Kaivo's page in the phone's settings.
- **REQ-REM-011** When the user comes back, check again. If it is allowed, schedule the reminders and say "Reminders are on".

**Where it matters (screen 3)**
- **REQ-REM-020** On screens where a reminder is chosen, show one quiet line while reminders are off: "Reminders are off on this phone." with "Turn on". No red.
- **REQ-REM-021** Saving always works, with or without permission.

**General**
- **REQ-REM-030** Permission already given or refused before the update is respected. Nobody who already allowed it sees screen 1.
- **REQ-REM-031** Turning a feature's reminders off in Settings (spec 027) is separate from the phone's permission. Say which of the two is off.
- **REQ-REM-032** Web keeps its current behaviour.
- **REQ-REM-033** Works for all three roles in spec 032. A professional sees "meeting or deadline" instead of "class or deadline".
- **REQ-REM-034** Large text, dark theme, screen reader, 44 pt targets. Look: [031 UI guide](../031-lms-connect/ui-guide.md).

## Notification icon

**Problem (reported by the owner):** reminders show a plain white shape instead of the Kaivo mark.

**Cause:** Android draws the small notification icon from its transparency only and ignores its colours. Kaivo sets no notification icon (`app.json` has no `expo-notifications` plugin entry), so Android falls back to the full app icon. That icon has a filled background, so all of it turns white.

- **REQ-REM-040** Add a notification icon: the K mark only, pure white on a transparent background, 96x96 px, with about 10% empty space around it. No background tile, no gold dot colour, no shadow. Draw it with `assets/brand/kaivo/make_icons.py`, like the other icons, as `mobile/assets/branding/notification-icon.png`.
- **REQ-REM-041** Set it in `app.json` through the `expo-notifications` plugin, with the brand colour `#063E2B` as the accent. It must apply to both local reminders and push messages from rooms and clubs.
- **REQ-REM-042** The mark must be readable at 24 dp. If the dot beside the K disappears at that size, make it larger or leave it out.
- **REQ-REM-043** Add a one-colour app icon (`android.adaptiveIcon.monochromeImage`) from the same drawing, so Kaivo also looks right when the user turns on themed icons.
- It needs `expo prebuild` and a new APK. It cannot be fixed by an update of the JavaScript alone.

## To check before building
- How Android 12 and older behave, where no permission is needed and only the phone's settings can block notifications.
- Whether reminders can arrive late on Android without the exact-alarm permission. If that permission is needed, it is a separate decision for the owner.

## Acceptance

| ID | Scenario | Expected |
|---|---|---|
| AC-01 | New user opens the app | No permission question |
| AC-02 | Saves the first deadline with a reminder | It is saved, then screen 1 appears |
| AC-03 | Turn on, then Allow | The reminder is scheduled at once |
| AC-04 | Not now | No question again for 14 days; the quiet line shows |
| AC-05 | Blocked in the phone, then allowed in its settings | Coming back says "Reminders are on" and schedules them |
| AC-06 | Permission was already allowed before the update | Nothing is asked |
| AC-07 | A local reminder and a push message arrive, light and dark phone theme | The K mark shows in the status bar and in the notification, never a white square |
| AC-08 | Themed icons on (Android 13 and later) | The home screen shows the one-colour K mark |

## Source
Pattern studied from UI by Made Good Designs ([notification permission request](https://madegooddesigns.com/inspiration/ui/permissions-request-mobile-minimal-b24f62a60eea)). Nothing was copied.
