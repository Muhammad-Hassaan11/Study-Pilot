# Offline/error interface delivery

Implemented 2026-10-14 following the three supplied screenshots. The follow-up clarified that the requested design is the app's error/offline presentation.

| Phase | Implementation | Evidence |
| --- | --- | --- |
| 1 — Overview | Connectivity listener, mint offline banner, actual native sync count, Review sync navigation, dismissible footer, streak ahead of next class. Existing sync lifecycle retained; duplicate Overview banner suppressed. | Browser test verifies offline event and Review sync navigation; existing native sync domain tests pass. |
| 2 — AI | Resting cloud illustration, category pills, recovery title/copy, real retry and timetable navigation, disabled composer/voice. Local draft hydration is independent of service access. Service failures during requests also enter recovery. | Browser tests verify unavailable capabilities, HTTP 503, draft preservation, disabled controls, recovery without resending, and normal save/Undo. |
| 3 — Projects | Compact retry banner, account-scoped saved previews, stale/read-only labeling, member avatars and progress, explicit local draft save/restore, stable operation IDs, online publication and joining. Authorization rejection removes previews. | Browser test verifies failed refresh across reload, saved draft across navigation, and access rejection clearing previews while retaining draft. |
| 4 — Checks | Typecheck, lint, domain suite, browser behavior and screenshot review. | `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test` (95 passing). Five targeted browser tests passed; all three offline/error browser tests passed again after final visual refinements. Final screenshots reviewed at 390 × 844. |

## UX details

- Local room drafts are saved with **Save draft on this device**. Unsaved edits retain the existing navigation guard. Publication remains an explicit **Create room** action after reconnecting; drafts are not counted in the personal sync queue.
- The web banner explains that personal offline editing requires the native app; it does not claim SQLite/browser offline parity.
- Sync footer avoids promising automatic sync when disabled by build configuration or when sign-in/review is required.
- Existing cream/teal/mint theme, serif typography, dark-mode tokens and bottom navigation remain in use. No dependencies or backend migrations were added for this interface.

## Automated browser verification

Command (preview server on port 8088):

```powershell
$env:EXPO_OFFLINE='1'
$env:CI='1'
node node_modules/expo/bin/cli start --web --port 8088
# Separate terminal:
$env:MOBILE_TEST_URL='http://localhost:8088'
node ../web/node_modules/@playwright/test/cli.js test tests/browser/offline-interface.spec.cjs tests/browser/ai-planner.spec.cjs --reporter=line --timeout=120000
```

The fixture uses local PostgreSQL-compatible test storage and intercepted service requests; these tests do not publish to production. Screenshots are written to `mobile/test-results/offline-ai.png`, `offline-rooms.png`, and `offline-overview.png`. Visual review caught and corrected chat auto-scroll clipping the recovery screen and oversized narrow-screen banners.

## Remaining device acceptance

Native Android/iOS airplane-mode, process-kill/restart, accessibility font scaling, and dark-mode visual checks have not been performed in this session. Physical-device validation of the existing SQLite outbox/reconnect worker and hosted deployment gates remains under specification 012. Browser recovery tests do not establish those native guarantees.
