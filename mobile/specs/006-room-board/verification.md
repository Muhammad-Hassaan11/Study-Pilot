# Phase 6 verification record

Review date: 2026-10-08 (America/Los_Angeles). Working-tree implementation; no deployment or release claim.

## Verification scope

- Mobile model suite: 40 tests including six room cases for progress/counts, ordering, validation, DST, countdown and invitation parsing.
- SQL suite: six tests execute the actual foundation and room migrations on an isolated PGlite PostgreSQL instance. Auth claims and roles are fixtures; this does not validate hosted Supabase configuration or real simultaneous connections.
- Browser suite: four Chrome journeys through Expo web, with Supabase HTTP calls intercepted and room operations executed against the actual SQL migration. Personal academic data is empty. Tests cover canonical board counts, equal editing and reopening, clipboard denial, removal of private content after membership loss, stale drafts, failed save, lost-response retry, creation, dirty navigation, reopening, and explicit joining after guest authentication.
- Final lint, TypeScript and 40 mobile unit tests passed after offline handling and field validation changes. The last complete six-case SQL run passed before the later activity-snapshot and deleted-task error-code refinements; its requested final rerun was declined. The passing clipboard/membership browser rerun loaded the refined SQL migration. Browser coverage was completed before the final network guard and focus changes, so native and final browser revalidation remain open.

## Acceptance evidence

| Scenario | Evidence and limits |
|---|---|
| AC-001 | SQL creation/retry test and browser creation with empty personal academics; creator membership and room are one transaction. |
| AC-002 | SQL enforces the ten-member limit and existing-member idempotency; independent simultaneous connections remain unmeasured. PGlite serializes its connection. |
| AC-003 | SQL denies outsider reads/invite/activity and direct table/helper access; invitation preview returns only name, subject, capacity and joined flag. Browser checks that preview exposes no task/member details. |
| AC-004 | Unit and browser fixture verifies 3/6, 50%, counts 2/1/3 and unchanged total when filters change. |
| AC-005 | SQL and browser complete Ali's task as Sara; actor and credited owner are independently asserted. |
| AC-006 | SQL verifies clearing current completion credit and preserving activity on reopen; browser checks progress decreases. |
| AC-007 | SQL rejects stale revisions and soft-deleted or missing targets; browser retains draft through conflict/failure and retries a lost response once. |
| AC-008 | Browser denies both modern and legacy clipboard writes; the app shows selectable fallback and never reports Copied. Web uses the modern clipboard promise because the installed Expo legacy fallback ignores a false execCommand result. |

## Profile and limitations

Windows host, Chrome channel, Expo SDK 57 web development mode, Light theme, 390×844 and 320×568 logical viewports, default browser text scale. Fixture names are Sara Ahmed/Ali Khan and Campus Sustainability; timestamps use Asia/Karachi with October 2099 deadlines to keep mutation fixtures independent of the wall clock. This is a functional fixture, not the canonical October 2026 visual fixture.

Reference inspected: `mobile/specs/images/download (1).png`, left Board. Browser captures in ignored `mobile/test-results/` show the narrow task board and clipboard failure. Screenshots represent scroll positions, not a complete canonical overlay review. No native screen-reader, 200% native text, dark-mode, real-device performance, or 95/100 latency claims are made.

Room state is refreshed while active on a 1.5-second polling interval, with server membership checked on every RPC. Backgrounding hides room data; membership denial or a fresh list without the room removes protected content. Account changes invalidate requests. This does not claim instantaneous server-push revocation; revoke-to-screen latency and production polling load remain release review items. Recoverable connection failures hide protected content while keeping safe editor drafts in memory; drafts are not queued for offline writes or persisted across an app restart.

Task deletion/restore is deliberately unavailable until a finite recovery policy exists. The server nevertheless rejects stale writes to tombstoned tasks and excludes tombstones from summaries. Room lifecycle and invitation rotation remain gated. Activity retains attributable task snapshots when completion/reopening changes credit.

## Reproduction

From `mobile`: `npm run typecheck`, `npm run lint`, `npm test`.

From `backend/tests`: `npm ci --ignore-scripts`, then `npm test`.

Browser checks require the existing Playwright installation in `web/node_modules`. Start Expo on a dedicated test port with `EXPO_PUBLIC_SUPABASE_URL=https://room-tests.example` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=public-test-key`, then run:

```powershell
$env:MOBILE_TEST_URL='http://localhost:8088'
node ../web/node_modules/@playwright/test/cli.js test --config playwright.config.cjs rooms.spec.cjs
```

The fake backend address is for intercepted tests only. Do not use it for Google sign-in or place test values in production environment files.

## Deployment prerequisites

Apply repository migrations in order through `202610080005_mobile_rooms.sql` to the same Supabase project as student profiles. `node backend/scripts/prepare-setup.mjs` generates a combined SQL Editor handoff for a new project only. Enable anonymous auth and Google, and enable manual identity linking for the existing guest-to-Google linking flow. Configure the Google provider callback and the app callback allowlist. Supply only the project URL and publishable key to the mobile environment. Install/update the development build for native module changes as needed. No hosted migration has been applied by this work. The user-provided project URL/publishable key were saved to ignored `mobile/.env.local`; the public auth settings confirmed Google enabled and anonymous sign-in disabled at inspection time.
