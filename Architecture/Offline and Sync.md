---
tags:
  - architecture/mobile
---

# Offline and Sync

Native and web storage adapters sit behind shared interfaces. The sync transport checks authentication and submits queued operations through the mobile_offline_sync RPC. This does not imply every feature is available offline.

## Source locations

- `mobile/src/lib/offline/database.native.ts`
- `mobile/src/lib/offline/database.web.ts`
- `mobile/src/lib/offline/sync-transport.ts`
- `mobile/src/lib/offline/sync-lifecycle.tsx`
- `mobile/src/lib/offline/schema.ts`

## Connections

- [[Architecture/Supabase Backend|Supabase Backend]]
