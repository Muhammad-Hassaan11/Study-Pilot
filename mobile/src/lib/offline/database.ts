// TypeScript's platform-neutral fallback; Metro resolves database.native.ts on
// Android/iOS and database.web.ts on web.
export { getDatabaseState, openOfflineDatabase, saveLocalChange } from './database.web';
export type { DatabaseState, OfflineDatabase, LocalChange } from './database.web';
