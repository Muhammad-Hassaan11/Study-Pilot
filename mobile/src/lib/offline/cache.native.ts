import { openOfflineDatabase, writeOffline } from './database.native';
import { WRITE_BASE_ONLY, WRITE_PROFILE, WRITE_SNAPSHOT } from './cache-sql';
import { createSqlSyncStore } from './sync-store';
import { profileDocument } from './personal-domain';
import { assertOwnerCanClear, purgeOwner } from './cleanup';

export type CachedDomain = 'academics' | 'planner' | 'grading' | 'profile' | 'study';

export async function cacheVerifiedProfile(owner: string, profileJson: string, active:()=>boolean=()=>true): Promise<void> {
  await writeOffline(async tx=>{
    if(!active())throw new Error('Account changed.');
    await tx.runAsync(WRITE_PROFILE,owner,profileJson,Date.now());
    const store=createSqlSyncStore({owner,read:tx,transaction:work=>work(tx),active,uuid:()=>{throw new Error('No operation expected.');}});
    await store.merge('profile',profileDocument(JSON.parse(profileJson),owner));
    const local=await tx.getFirstAsync<{projected_json:string}>("SELECT projected_json FROM domain_documents WHERE owner=? AND domain='profile'",owner);
    if(local)await tx.runAsync('UPDATE workspaces SET profile_json=? WHERE owner=?',local.projected_json,owner);
    if(!active())throw new Error('Account changed.');
  });
}

export async function readCachedProfile(owner: string): Promise<string | null> {
  const db = await openOfflineDatabase();
  const row = await db.getFirstAsync<{ profile_json: string | null }>(
    'SELECT profile_json FROM workspaces WHERE owner = ?', owner,
  );
  return row?.profile_json ?? null;
}

export async function cacheDomainSnapshot(owner: string, domain: CachedDomain, json: string, revision: number): Promise<void> {
  await writeOffline(async tx => {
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

export async function checkOwnerCleanup(owner:string,discard:boolean):Promise<void>{
  await writeOffline(tx=>assertOwnerCanClear(tx,owner,discard));
}
export async function clearCachedOwner(owner: string,discard=false): Promise<void> {
  await writeOffline(tx=>purgeOwner(tx,owner,discard));
}
