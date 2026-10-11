# Web backend

Server persistence, domain calculations, validation, and service adapters live in `lib/`. Existing `@/lib/*` imports resolve here. API route handlers remain in `../src/app/api/` as required by Next.js.

Some pure domain helpers are also consumed by frontend components. They must remain free of server secrets; server-only stores are imported only by server/API code. Shared Supabase migrations and setup live in `../../backend/`.
