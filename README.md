# StudyPilot

StudyPilot is a cross-platform student workspace for planning study, managing academic records, collaborating in private rooms, and organizing career work.

The repository contains three cooperating surfaces:

- **Web** — a Next.js 16 App Router application.
- **Mobile** — an Expo SDK 57 / React Native application for Android, iOS, and web preview.
- **Shared backend** — Supabase migrations, row-level security, RPCs, and Edge Functions.

The web application also has a separate local-disk SQLite persistence layer. Supabase is not a replacement for that web store.

## Current status

StudyPilot is an active local-development codebase with substantial implemented functionality and automated coverage. It is **not yet a verified public production release**.

Implemented areas include academic planning, courses, timetable, deadlines, exams, attendance, grading/GPA, mobile overview and focus, notes/journal, reminders, career/CV tools, timetable image import, offline SQLite/sync infrastructure, private rooms, chat, Library files, reports, web study-source PDF extraction, AI planner contracts, authentication foundations, migrations, and ownership/RLS checks.

Release work still requires hosted Supabase verification, real OAuth callback/linking tests, physical-device accessibility and notification testing, operational moderation/retention decisions, deployed file-transfer functions, and representative performance/usability evidence. Passing local tests does not certify a hosted or native release.

## Repository layout

```text
.
├── web/                         Next.js web app
│   ├── src/app/                 Routes, layouts, API handlers, route styles
│   ├── frontend/components/     Browser UI components
│   ├── backend/lib/             SQLite stores, domain logic, validation, adapters
│   └── tests/                   Unit, integration, and Playwright browser tests
├── mobile/                      Expo / React Native app
│   ├── src/app/                 Expo Router screens
│   ├── src/features/            Feature providers, models, UI, and platform code
│   ├── src/lib/offline/         SQLite cache, sync, connectivity, and lifecycle
│   └── tests/                   Mobile domain and integration tests
├── backend/                     Shared Supabase schema, functions, scripts, tests
├── specs/                       Product, web, mobile, and backend specifications
├── Architecture/                Curated architecture notes and diagrams
└── history/                     Prompt and implementation history
```

## Architecture

### Web

The web client uses Next.js, React, and TypeScript. Route entry points live in `web/src/app/`; reusable UI lives in `web/frontend/components/`; server-side persistence and domain logic live in `web/backend/lib/`.

Major workflows include the workspace, attendance, GPA planner, rooms, questions, notifications, moderation, private study sources, authentication callbacks, and migration.

Web records are stored in SQLite through Node's built-in SQLite support. The default database is `.data/studypilot.sqlite`; configure `STUDYPILOT_DB_PATH` for another persistent location. This is a single-process, local-disk design and is not configured for ephemeral or horizontally scaled deployment.

### Mobile

The mobile app uses Expo Router. Every screen under `mobile/src/app/` is a route; feature logic belongs under `mobile/src/features/`; platform-specific implementations use `.native`, `.web`, or platform modules.

Mobile includes local SQLite-backed personal data and synchronization infrastructure. Offline behavior is intentionally scope-qualified: local caching and sync code exist, but full offline editing and native release guarantees remain subject to the mobile specifications and audit.

### Shared Supabase backend

`backend/supabase/migrations/` contains shared schema, RPCs, ownership rules, and RLS policies. Apply migrations in filename order to one Supabase project shared by mobile and connected features.

Edge Function areas include `mobile-ai-planner`, `timetable-import`, and `mobile-room-file`. Provider secrets and service-role credentials must remain in Supabase/server configuration and never be shipped in mobile `EXPO_PUBLIC_*` variables or browser bundles.

## Requirements

- Node.js **22.13 or newer** for workspace/web commands.
- npm.
- Expo tooling plus a compatible Android/iOS environment or EAS development build for native work.
- Playwright's installed browser setup for browser tests.
- A configured Supabase project for hosted integration.

## Quick start

```powershell
npm.cmd ci
npm.cmd run dev
```

Open <http://localhost:3000>. The web preview uses a local guest workspace and writes to `.data/studypilot.sqlite`.

Workspace commands:

```powershell
npm.cmd run dev          # Next.js development server
npm.cmd run build        # Production web build
npm.cmd run start        # Serve the production web build
npm.cmd test             # Web tests
npm.cmd run typecheck    # Web TypeScript check
npm.cmd run mobile       # Expo development server
npm.cmd run mobile:web   # Expo web preview
npm.cmd run mobile:check # Mobile typecheck, lint, and tests
```

### Web checks

```powershell
npm.cmd test
npm.cmd run typecheck
npx.cmd playwright test
npm.cmd run build
```

Browser suites use their own server and test database. If the local Next.js preview encounters the documented Windows Turbopack cache issue, use `npm.cmd run dev -- --webpack`.

### Mobile checks

```powershell
cd mobile
npm.cmd install
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd start
```

For the isolated Expo web preview used by browser checks:

```powershell
$env:EXPO_NO_DOTENV='1'
npm.cmd exec expo start -- --web --port 8087
```

Keep this preview free of real Supabase credentials. The mobile browser suites use the Playwright installation under `web/node_modules`, as documented in `mobile/README.md`.

### Backend checks

```powershell
npm.cmd --prefix backend/tests install
npm.cmd --prefix backend/tests test
```

Backend tests apply migrations in isolation with PGlite and exercise academic, room, file, AI, and sync contracts. A passing local test does not imply that hosted migrations were applied.

## Environment configuration

```powershell
Copy-Item web/.env.example web/.env.local
Copy-Item mobile/.env.example mobile/.env.local
```

`web/.env.example` documents the SQLite path, Supabase URL/publishable key, moderation settings, recovery duration, and optional server-side AI quiz settings. Server secrets must not use `NEXT_PUBLIC_` prefixes.

`mobile/.env.example` documents `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and optional `EXPO_PUBLIC_WEBSITE_URL`. Use the same Supabase project URL and publishable key as the web app. Never put service-role keys or OAuth client secrets in the mobile environment.

The authoritative Supabase setup and security guidance is in [`backend/README.md`](backend/README.md): create/configure the project, apply only unapplied migrations in order, configure exact callbacks, enable required auth modes, review RLS with multiple users, deploy required Edge Functions, and verify hosted behavior.

## Data and security boundaries

- Web planner/community data is stored in the web server's SQLite database.
- Mobile personal data is stored locally first and uses Supabase for configured cloud features and synchronization.
- Supabase RLS and server-side ownership checks are part of the security model.
- Losing an unlinked guest identity can make its workspace unrecoverable.
- Account deletion, shared-room retention/recovery, moderation operations, and backup/purge policies remain gated by explicit operational decisions.
- File validation limits size and structure, but it is not antivirus scanning.

## Documentation and specifications

- [`Architecture/START HERE.md`](Architecture/START%20HERE.md) — architecture map and navigation.
- [`specs/README.md`](specs/README.md) — specification index.
- [`backend/README.md`](backend/README.md) — Supabase setup, auth, migrations, and operational gates.
- [`mobile/README.md`](mobile/README.md) — mobile commands and limitations.
- [`specs/mobile/implementation-audit.md`](specs/mobile/implementation-audit.md) — evidence and remaining native/hosted gates.
- [`specs/web/spec.md`](specs/web/spec.md) — web product requirements.

Architecture notes describe source ownership as inspected in the repository; they do not assert that hosted services, OAuth, Edge Functions, or app-store builds have been deployed.

## Contribution guidelines

Keep route and platform boundaries intact. Add web screens under `web/src/app/`, web components under `web/frontend/components/`, mobile routes under `mobile/src/app/`, and mobile feature logic under `mobile/src/features/`. Add schema changes as new ordered Supabase migrations rather than editing an applied migration.

Before handoff, run the smallest relevant unit/browser/backend checks and typecheck. For mobile changes, also run lint. Update the relevant specification or architecture note when a feature boundary, persistence contract, or release limitation changes.

## License

The mobile package includes [`mobile/LICENSE`](mobile/LICENSE). Review package-level licensing and dependency notices before redistribution.
