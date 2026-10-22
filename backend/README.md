# Shared StudyPilot backend

[Shared backend specification index](../specs/backend/README.md).

This folder owns shared Supabase schema and authentication setup for web and mobile. The existing web API routes remain in `web/src/app/api/`; their server modules are in `web/backend/lib/`.

## Mobile implementation audit (2026-10-09)

All nine migrations now apply in order in isolated PGlite tests. The attendance migration
contained malformed duplicated SQL and was repaired; the new academic integration suite
covers its actual RPCs, grading versions, retries and owner isolation. Run
`npm --prefix backend/tests test` from the workspace root. No hosted migrations were applied.

Use migrations through `202610090003_mobile_files.sql` for the complete mobile feature set.
Deploy `supabase/functions/mobile-room-file` separately for file transfer. Reporting requires
actual operator configuration; the SQL gate must stay closed until that exists.
The generated fresh-project handoff can be rebuilt with `node backend/scripts/prepare-setup.mjs`.
For existing projects apply only unapplied migrations, never the full fresh-project script.

The older setup notes below are historical and do not establish current hosted configuration.

## Original foundation setup context

The Phase 1 client integration, PKCE callback, anonymous sign-in, manual Google linking, shared profile schema, RLS, and optimistic profile-save RPC are prepared. No hosted Supabase or Google Cloud project was created: this session has no connected account/browser access, project URL, publishable key, or Google credentials. Configuration examples are not live project configuration.

Use one Supabase project for both applications. The initial shared table is `student_profiles`. The legacy web planner uses SQLite and must be migrated/bridged before claiming existing study records synchronize to mobile. Do not seed old browser students into new Supabase users by matching names or emails.

## New project setup

1. In the user's Supabase organization, create **StudyPilot**. Region and plan need the owner's account choices; no paid plan has been purchased.
2. Apply `supabase/migrations/202610070001_foundation.sql`. Review RLS with two real users and an anonymous user before public release.
3. Enable anonymous sign-ins and manual identity linking in Auth. Configure abuse controls appropriate to the deployment. A guest is a real Supabase anonymous user; it is not the unauthenticated public role.
4. Set the production website as Auth Site URL. Allow exact web `/auth/callback`, mobile `studypilot://auth/callback`, and explicitly needed development callbacks. Avoid production wildcards.
5. In Google Cloud create a dedicated project with display name **StudyPilot**. Configure OAuth consent branding, actual application/support contact/domain, requested basic identity scopes, and test users while the app is in testing.
6. Create a **Web application** OAuth client. Its authorized redirect URI is the exact Supabase Auth callback shown by the dashboard, normally `https://<project-ref>.supabase.co/auth/v1/callback`. Supply production web origins where required. Put its client ID and secret into Supabase's Google provider settings; never ship the secret to either app.
7. Create an **Android** OAuth client for the final application ID and actual signing certificate SHA-1. Current proposed development ID is `app.studypilot.mobile`; confirm ownership/name before a store release. Register the development/release signing certificates that will actually be used. SHA-1 cannot be invented before signing credentials exist.
8. Defer the **iOS** OAuth client until the iOS app/team/signing configuration is prepared, as requested. Current proposed bundle ID is `app.studypilot.mobile`; confirm before release.
9. This implementation uses Google OAuth through the system browser and Supabase PKCE. That flow uses the Web OAuth client for both web and mobile. Android/iOS client registrations are for native Google sign-in if added; registering them does not itself enable native SDK login.
10. Set the same project URL and publishable key in `mobile/.env.local` and `web/.env.local` from each example. Restart the development servers. Service-role and Google secrets remain server/dashboard-only.
11. Test development builds for the custom native scheme. Expo Go is not evidence that a production custom-scheme OAuth callback works.

## Account behavior and migration

Link an anonymous account with `linkIdentity`, preserving its Supabase user ID. A Google identity already attached to another account must produce a recoverable conflict; do not sign out or replace the guest during that failure. Anonymous sessions are not recoverable after loss until linked.

Before integrating the legacy web planner, require the current valid legacy session and verified Supabase user to authorize an explicit migration. Review both accounts' data, migrate transactionally/idempotently, preserve shared attribution, and handle existing cloud records without automatic merge. The old `web/.data/` is preserved. No remote data migration or deletion was run.

Cloud account deletion stays gated pending the real personal/shared retention and purge policy. Local device-preview deletion affects only its one local profile record and states this explicitly.

## Verification still required against the hosted project

- Anonymous creation works; read/write RLS denies another student's profile.
- Guest-to-Google linking keeps the same ID/profile; cancellation/conflict preserves the guest.
- Web and native callback/code exchange work with exact allowed redirects.
- Two sessions see the same saved profile; stale revision is rejected.
- Token expiry/sign-out clear protected views; old async results cannot repopulate them.
- Android/iOS builds use real app IDs and signing registrations.
