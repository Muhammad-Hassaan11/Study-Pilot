import type { SqlConnection } from './sql.ts';
export async function assertOwnerCanClear(tx:SqlConnection,owner:string,discard:boolean){
  const row=await tx.getFirstAsync<{count:number}>('SELECT COUNT(*) AS count FROM outbox WHERE owner=?',owner);
  if(row?.count&&!discard)throw new Error('Pending changes remain. Sync them or explicitly choose to discard before signing out.');
}
export async function purgeOwner(tx:SqlConnection,owner:string,discard:boolean){
  await assertOwnerCanClear(tx,owner,discard);
  await tx.runAsync('DELETE FROM workspaces WHERE owner=?',owner);
}
