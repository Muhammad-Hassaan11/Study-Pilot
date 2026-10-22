---
tags:
  - architecture/backend
---

# Supabase Backend

Shared backend source owns SQL migrations, RPCs and policies, function handlers, and setup scripts. Source files establish implementation structure, not whether a remote project has applied them.

## Source locations

- `backend/supabase/migrations`
- `backend/supabase/config.toml`
- `backend/scripts`

## Connections

- [[Architecture/Edge Functions|Edge Functions]]
- [[Architecture/Shared Domain|Shared Domain]]
