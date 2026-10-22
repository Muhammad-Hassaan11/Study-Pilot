---
tags:
  - architecture/web
---

# Web Persistence

Server stores, calculations and validators live here. The web planner uses Node SQLite; do not read the diagram as automatic synchronization of all web records to mobile. Pure calculation helpers can also be consumed by UI code.

## Source locations

- `web/backend/lib/store.ts`
- `web/backend/lib/social-store.ts`
- `web/backend/lib/study-store.ts`
- `web/backend/lib/practice-store.ts`
- `web/backend/lib/exact.ts`
- `web/backend/README.md`
