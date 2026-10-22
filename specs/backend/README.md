# Supabase and backend specifications

StudyPilot has a shared Supabase backend for mobile and connected web features, plus local web server code. This index keeps the backend contract beside the web and mobile specifications while the operational instructions remain near their source.

## Source of truth

- [Backend setup and account behavior](../../backend/README.md) — authentication, RLS, migrations, environment setup, and hosted verification gates.
- [Mobile product specification](../mobile/spec.md) — client requirements that depend on shared cloud data.
- [Web phased specification](../web/spec.md) — original web requirements and release conditions.
- [Groq planner function setup](../../backend/supabase/functions/mobile-ai-planner/README.md) — provider setup for mobile AI planning.
- [AI planner scope](../mobile/010-ai-planner/README.md) — input, execution, and acceptance requirements.
- [Timetable photo import](../mobile/020-timetable-import/spec.md) and [implementation record](../mobile/020-timetable-import/implementation.md) — image extraction, validation, confirmation, and backend deployment.

## Ownership

- SQL schema and row-level security: `backend/supabase/migrations/`.
- Edge functions: `backend/supabase/functions/`.
- Shared backend tests: `backend/tests/`.
- Web API routes: `web/src/app/api/`; web server modules: `web/backend/lib/`.

For a new backend feature, add its contract under this folder and link the related mobile/web specification and implementation source. A migration file or function README remains with the code it configures.
