# StudyPilot mobile

Expo SDK 57 / React Native application with account profiles, courses, timetable,
deadlines, attendance, grading/GPA, private rooms, chat, Library, reminders and notifications.

Read the [eight-phase specification](../specs/mobile/README.md) and the
[implementation audit and remaining release gates](../specs/mobile/implementation-audit.md).
Implementation is present; this is no longer the Expo starter. It is not yet a verified native release.

## Run and check

```powershell
npm install
npm start
npm run typecheck
npm run lint
npm test
```

Routes are in `src/app/`; shared feature logic is in `src/features/`.
The workspace root also provides `npm run mobile:check`.

For isolated device-preview browser tests, start Expo in a separate terminal with
`EXPO_NO_DOTENV=1` and no exported Supabase variables, on port 8087. This avoids using
real accounts. Keep normal development credentials in ignored `.env.local`.

```powershell
$env:EXPO_NO_DOTENV='1'
npm exec expo start -- --web --port 8087
```

Then, with the existing Playwright installation in `../web/node_modules`:

```powershell
node ../web/node_modules/@playwright/test/cli.js test --config playwright.config.cjs foundation.spec.cjs courses.spec.cjs attendance.spec.cjs integration.spec.cjs
```

The separate `rooms.spec.cjs` suite needs the intercepted fake backend configuration
explained in [Phase 6 verification](../specs/mobile/006-room-board/verification.md).
Do not run it against a real account. Backend tests use isolated PGlite:

```powershell
npm --prefix ../backend/tests test
```

## Connected features

See [backend setup](../backend/README.md). Apply all unapplied migrations in order.
The file upload/download feature additionally needs the `mobile-room-file` Edge Function.
Public Supabase URL/key belong in `.env.local`; server secrets never belong in the mobile app.
Anonymous authentication, Google linking and exact callback URLs must be configured and
verified against the actual hosted project. A device preview does not synchronize to cloud.

In-app and device/browser notifications are separate preferences. Current device delivery
is an at-most-once foreground attempt with generic copy. Background/closed-app delivery is
unsupported. The UI discloses this. Native delivery and screen-reader behavior still need
physical-device acceptance; an Android JavaScript export does not establish that evidence.

Cloud deletion, room departure/deletion/recovery, and operator reporting remain gated by
real operational policy/configuration. Local deletion removes the device workspace's profile,
courses, planner, attendance, grading and notification preferences.
