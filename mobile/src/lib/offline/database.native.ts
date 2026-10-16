import * as SQLite from 'expo-sqlite';

import { CREATE_SCHEMA_V1, CREATE_SCHEMA_V2, SCHEMA_VERSION } from './schema';
import type { SqlConnection } from './sql';

export type OfflineDatabase = SQLite.SQLiteDatabase;
export type DatabaseState =
  | { status: 'initializing' }
  | { status: 'ready'; version: number }
  | { status: 'migration-failed' | 'storage-failed'; error: Error };

let opening: Promise<OfflineDatabase> | undefined;
let state: DatabaseState = { status: 'initializing' };
let writes: Promise<unknown> = Promise.resolve();

// A dedicated connection keeps unrelated reads outside the transaction and
// enables foreign keys BEFORE BEGIN (Expo's exclusive helper opens a new
// connection whose per-connection foreign_keys pragma is otherwise unset).
async function transaction<T>(work: (tx: SqlConnection) => Promise<T>): Promise<T> {
  const db=await SQLite.openDatabaseAsync('studypilot.db',{useNewConnection:true});
  try {
    await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
    try { const result=await work(db); await db.execAsync('COMMIT'); return result; }
    catch(error){await db.execAsync('ROLLBACK').catch(()=>{});throw error;}
  } finally { await db.closeAsync(); }
}
export function writeOffline<T>(work: (tx: SqlConnection) => Promise<T>): Promise<T> {
  const result=writes.then(async()=>{await openOfflineDatabase();return transaction(work);});
  writes=result.catch(()=>{});
  return result;
}

export function getDatabaseState(): DatabaseState { return state; }

export function openOfflineDatabase(): Promise<OfflineDatabase> {
  if (!opening) {
    state = { status: 'initializing' };
    opening = initialize().catch((error: unknown) => {
      opening = undefined;
      throw error;
    });
  }
  return opening;
}

export type LocalChange = {
  owner: string;
  domain: string;
  entityId: string;
  operationId: string;
  operationKind: string;
  payloadVersion: number;
  payloadJson: string;
  projectedJson: string;
  documentSchemaVersion: number;
  baseRevision: number | null;
  dependenciesJson?: string;
};

// The caller validates domain data before invoking this storage primitive.
// Projection and outbox intent either both commit or neither does.
export async function saveLocalChange(change: LocalChange): Promise<void> {
  if (!change.owner || !change.domain || !change.operationId || !change.entityId)
    throw new Error('Local change identity is incomplete.');
  try {
    await writeOffline(async (tx) => {
      await tx.runAsync('INSERT OR IGNORE INTO workspaces (owner) VALUES (?)', change.owner);
      const document = await tx.getFirstAsync<{ base_json: string | null; base_revision: number | null; last_pulled_at: number | null; download_state: string }>(
        'SELECT base_json, base_revision, last_pulled_at, download_state FROM domain_documents WHERE owner = ? AND domain = ?',
        change.owner, change.domain,
      );
      const sequence = await tx.getFirstAsync<{ next_sequence: number }>(
        'SELECT COALESCE(MAX(local_sequence), 0) + 1 AS next_sequence FROM outbox WHERE owner = ?', change.owner,
      );
      await tx.runAsync(
        `INSERT INTO domain_documents
         (owner, domain, schema_version, base_json, base_revision, projected_json, last_pulled_at, download_state)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(owner, domain) DO UPDATE SET schema_version = excluded.schema_version,
           projected_json = excluded.projected_json`,
        change.owner, change.domain, change.documentSchemaVersion,
        document?.base_json ?? null, document?.base_revision ?? null,
        change.projectedJson, document?.last_pulled_at ?? null, document?.download_state ?? 'uninitialized',
      );
      await tx.runAsync(
        `INSERT INTO outbox
         (owner, operation_id, domain, entity_id, operation_kind, payload_version, payload_json,
          base_revision, local_sequence, dependencies_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        change.owner, change.operationId, change.domain, change.entityId, change.operationKind,
        change.payloadVersion, change.payloadJson, change.baseRevision, sequence?.next_sequence ?? 1,
        change.dependenciesJson ?? '[]',
      );
    });
    state = { status: 'ready', version: SCHEMA_VERSION };
  } catch (cause) {
    const error = new Error('Local change was not saved. Try again; existing data was kept.', { cause });
    state = { status: 'storage-failed', error };
    throw error;
  }
}

async function initialize(): Promise<OfflineDatabase> {
  let db: OfflineDatabase;
  try {
    db = await SQLite.openDatabaseAsync('studypilot.db');
    await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  } catch (cause) {
    const error = new Error('Local database could not be opened.', { cause });
    state = { status: 'storage-failed', error };
    throw error;
  }

  try {
    await transaction(async (tx) => {
      await tx.execAsync(`CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        applied_at INTEGER NOT NULL
      );`);
      const applied = await tx.getFirstAsync<{ version: number }>(
        'SELECT MAX(version) AS version FROM schema_migrations',
      );
      const version = applied?.version ?? 0;
      if (version > SCHEMA_VERSION) throw new Error('Local database was created by a newer app version.');
      if (version < 1) {
        await tx.execAsync(CREATE_SCHEMA_V1);
        await tx.runAsync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', 1, Date.now());
      }
      if(version<2){
        await tx.execAsync(CREATE_SCHEMA_V2);
        await tx.runAsync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',2,Date.now());
      }
    });
    state = { status: 'ready', version: SCHEMA_VERSION };
    return db;
  } catch (cause) {
    await db.closeAsync().catch(() => {});
    const error = new Error('Local database migration failed. Existing data was kept.', { cause });
    state = { status: 'migration-failed', error };
    throw error;
  }
}
