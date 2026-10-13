import { openOfflineDatabase } from './database.native';
import { WRITE_BASE_ONLY, WRITE_PROFILE, WRITE_SNAPSHOT } from './cache-sql';

export type CachedDomain = 'academics' | 'planner' | 'grading';

export async function cacheVerifiedProfile(owner: string, profileJson: string): Promise<void> {
  const db = await openOfflineDatabase();
  await db.runAsync(
    WRITE_PROFILE,
    owner, profileJson, Date.now(),
  );
}

export async function readCachedProfile(owner: string): Promise<string | null> {
  const db = await openOfflineDatabase();
  const row = await db.getFirstAsync<{ profile_json: string | null }>(
    'SELECT profile_json FROM workspaces WHERE owner = ?', owner,
  );
  return row?.profile_json ?? null;
}

export async function cacheDomainSnapshot(owner: string, domain: CachedDomain, json: string, revision: number): Promise<void> {
  const db = await openOfflineDatabase();
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.runAsync('INSERT OR IGNORE INTO workspaces (owner) VALUES (?)', owner);
    const pending = await tx.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM outbox WHERE owner = ? AND domain = ?', owner, domain,
    );
    if (pending?.count) {
      await tx.runAsync(
        WRITE_BASE_ONLY,
        owner, domain, json, revision, Date.now(),
      );
    } else {
      await tx.runAsync(
        WRITE_SNAPSHOT,
        owner, domain, json, revision, json, Date.now(),
      );
    }
  });
}

export async function readCachedDomain(owner: string, domain: CachedDomain): Promise<string | null> {
  const db = await openOfflineDatabase();
  const row = await db.getFirstAsync<{ projected_json: string | null }>(
    `SELECT projected_json FROM domain_documents
     WHERE owner = ? AND domain = ? AND download_state = 'complete'`, owner, domain,
  );
  return row?.projected_json ?? null;
}

export async function clearCachedOwner(owner: string): Promise<void> {
  const db = await openOfflineDatabase();
  await db.runAsync('DELETE FROM workspaces WHERE owner = ?', owner);
}
