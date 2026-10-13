import { openOfflineDatabase } from './database.native';

export type LegacyDeviceSnapshot = {
  owner: string;
  profileJson: string;
  academicsJson: string;
  plannerJson: string;
  gradingJson: string;
  studyJson: string | null;
};

// Recovery copy under the original device identity. The existing explicit
// Google import remains the only path that assigns these records to an account.
export async function snapshotLegacyDevice(value: LegacyDeviceSnapshot): Promise<void> {
  const db=await openOfflineDatabase();
  await db.withExclusiveTransactionAsync(async tx=>{
    const existing=await tx.getFirstAsync<{owner:string}>(
      'SELECT owner FROM legacy_imports WHERE owner=? AND source=? AND source_version=?',
      value.owner,'device-async-storage',1,
    );
    if(existing)return;
    await tx.runAsync(
      `INSERT INTO workspaces (owner, profile_json, last_verified_at)
       VALUES (?, ?, NULL) ON CONFLICT(owner) DO NOTHING`,value.owner,value.profileJson,
    );
    for(const [domain,json] of [
      ['academics',value.academicsJson],['planner',value.plannerJson],
      ['grading',value.gradingJson],['study-legacy',value.studyJson],
    ] as const){
      if(json===null)continue;
      await tx.runAsync(
        `INSERT INTO domain_documents
         (owner,domain,schema_version,base_json,base_revision,projected_json,download_state)
         VALUES (?, ?, 1, ?, NULL, ?, 'complete')
         ON CONFLICT(owner,domain) DO NOTHING`,value.owner,domain,json,json,
      );
    }
    await tx.runAsync(
      'INSERT INTO legacy_imports (owner, source, source_version, imported_at) VALUES (?, ?, ?, ?)',
      value.owner,'device-async-storage',1,Date.now(),
    );
  });
}
