import { parseAcademics, type AcademicData } from '../../features/courses/model.ts';
import { canonical, parseSyncDocument, replayOperation, targetUnchanged, type SyncDocument } from './sync-domain.ts';
import { SyncError, dependencies, type SyncDomain, type SyncOperation, type SyncStore } from './sync-model.ts';
import type { SqlConnection, SqlTransaction } from './sql.ts';
import { archiveVersions, archiveImpact, type ArchiveWorkspace } from './archive-review.ts';

type DocumentRow = { base_json: string | null; base_revision: number | null; projected_json: string | null; download_state: string };
export function createSqlSyncStore(options: {
  owner: string; read: SqlConnection; transaction: SqlTransaction; active: () => boolean;
  uuid: () => string; now?: () => number;
}) {
  const {owner,read,transaction,uuid}=options;
  const now=options.now??Date.now;
  function guard(){if(!options.active())throw new SyncError('28000','Account changed. Local work was kept.');}
  const row=(tx: SqlConnection,domain: SyncDomain)=>tx.getFirstAsync<DocumentRow>(
    'SELECT base_json, base_revision, projected_json, download_state FROM domain_documents WHERE owner=? AND domain=?',owner,domain);
  const list=(tx=read)=>tx.getAllAsync<SyncOperation>('SELECT * FROM outbox WHERE owner=? ORDER BY local_sequence',owner);
  async function academics(tx: SqlConnection): Promise<AcademicData> {
    const data=await row(tx,'academics');
    if(!data?.projected_json || data.download_state!=='complete')throw new SyncError('22023','Download courses before editing related records.');
    return parseAcademics(data.projected_json,owner);
  }
  async function review(tx: SqlConnection,op: SyncOperation,remote: SyncDocument,reason: string) {
    const local=await row(tx,op.domain);
    await tx.runAsync(`INSERT OR REPLACE INTO sync_conflicts
      (owner,conflict_id,operation_id,domain,base_json,local_json,remote_json,reason,state)
      VALUES (?,?,?,?,?,?,?,?,'unresolved')`,owner,op.operation_id,op.operation_id,op.domain,
      op.base_document_json,JSON.stringify({change:JSON.parse(op.payload_json),document:local?.projected_json?JSON.parse(local.projected_json):null}),JSON.stringify(remote),reason);
    await tx.runAsync("UPDATE outbox SET state='conflict',last_error=?,next_retry_at=NULL WHERE owner=? AND operation_id=?",reason,owner,op.operation_id);
  }
  async function reconcile(tx: SqlConnection,domain: SyncDomain,incoming: SyncDocument) {
    const existing=await row(tx,domain);
    const remote=existing?.base_json && (existing.base_revision??-1)>incoming.revision
      ?parseSyncDocument(owner,domain,JSON.parse(existing.base_json)):incoming;
    let projected=remote;
    const pending=(await list(tx)).filter(item=>item.domain===domain);
    const academic=domain==='academics'?remote as AcademicData:pending.length&&domain!=='profile'&&domain!=='study'?await academics(tx):parseAcademics(null,owner);
    for(const op of pending) {
      if(op.state==='conflict'||op.state==='rejected')continue;
      try { projected=replayOperation(projected,op,academic,now()); }
      catch(error) { await review(tx,op,remote,error instanceof Error?error.message:'Local change needs review.'); }
    }
    await tx.runAsync(`INSERT INTO domain_documents
      (owner,domain,schema_version,base_json,base_revision,projected_json,last_pulled_at,download_state)
      VALUES (?,?,1,?,?,?,?,'complete') ON CONFLICT(owner,domain) DO UPDATE SET
      base_json=excluded.base_json,base_revision=excluded.base_revision,projected_json=excluded.projected_json,
      last_pulled_at=excluded.last_pulled_at,download_state='complete'`,
      owner,domain,JSON.stringify(remote),remote.revision,JSON.stringify(projected),now());
    if(domain==='profile')await tx.runAsync('UPDATE workspaces SET profile_json=? WHERE owner=?',JSON.stringify(projected),owner);
  }
  async function replace(tx: SqlConnection,op: SyncOperation,remote: SyncDocument) {
    const newId=uuid();
    const payload={...JSON.parse(op.payload_json),operation:newId,revision:remote.revision};
    if(op.domain==='study')payload.study={...payload.study,id:newId};
    const replacement={...op,operation_id:newId,payload_json:JSON.stringify(payload),base_revision:remote.revision,
      base_document_json:JSON.stringify(remote),attempts:op.attempts+1,state:'pending' as const};
    replayOperation(remote,replacement,op.domain==='academics'?remote as AcademicData:op.domain==='profile'||op.domain==='study'?parseAcademics(null,owner):await academics(tx),now());
    await tx.runAsync(`UPDATE outbox SET operation_id=?,payload_json=?,base_revision=?,base_document_json=?,
      attempts=?,state='pending',last_error=NULL,next_retry_at=NULL WHERE owner=? AND operation_id=?`,
      newId,replacement.payload_json,remote.revision,replacement.base_document_json,replacement.attempts,owner,op.operation_id);
    for(const child of await list(tx)) {
      const deps=dependencies(child);
      if(deps.includes(op.operation_id))await tx.runAsync('UPDATE outbox SET dependencies_json=? WHERE owner=? AND operation_id=?',
        JSON.stringify(deps.map(id=>id===op.operation_id?newId:id)),owner,child.operation_id);
    }
    await tx.runAsync("UPDATE sync_conflicts SET state='resolved' WHERE owner=? AND operation_id=?",owner,op.operation_id);
  }
  const store: SyncStore = {
    list:()=>list(),
    async accepted(){return new Set((await read.getAllAsync<{operation_id:string}>('SELECT operation_id FROM sync_receipts WHERE owner=?',owner)).map(r=>r.operation_id));},
    async acknowledge(op,value){await transaction(async tx=>{
      guard();
      const remote=parseSyncDocument(owner,op.domain,value);
      const current=await tx.getFirstAsync<SyncOperation>('SELECT * FROM outbox WHERE owner=? AND operation_id=?',owner,op.operation_id);
      if(!current)return;
      if(current.payload_json!==op.payload_json)throw new SyncError('PROTOCOL','Pending operation changed during sync.');
      await tx.runAsync('INSERT OR IGNORE INTO sync_receipts(owner,operation_id,accepted_at) VALUES(?,?,?)',owner,op.operation_id,now());
      await tx.runAsync('DELETE FROM outbox WHERE owner=? AND operation_id=?',owner,op.operation_id);
      await reconcile(tx,op.domain,remote);guard();
    });},
    async fail(op,kind,message,retryAt){await transaction(async tx=>{
      guard();await tx.runAsync('UPDATE outbox SET state=?,attempts=attempts+1,last_error=?,next_retry_at=? WHERE owner=? AND operation_id=?',
        kind==='retry'?'pending':'rejected',message,retryAt??null,owner,op.operation_id);guard();
    });},
    async conflict(op,value,reason){await transaction(async tx=>{
      guard();const remote=parseSyncDocument(owner,op.domain,value);
      // A changed unrelated record may be rebased only after definitive rejection.
      // Uncertain network failures always retry the unchanged operation instead.
      let canRebase=op.operation_kind!=='archive'&&op.attempts<3 && targetUnchanged(op,remote);
      if(canRebase)try {
        replayOperation(remote,{...op,operation_id:'preview',payload_json:JSON.stringify({...JSON.parse(op.payload_json),operation:'preview',revision:remote.revision})},
          op.domain==='academics'?remote as AcademicData:op.domain==='profile'||op.domain==='study'?parseAcademics(null,owner):await academics(tx),now());
      }catch{canRebase=false;}
      if(canRebase)await replace(tx,op,remote);
      else await review(tx,op,remote,reason);
      await reconcile(tx,op.domain,remote);guard();
    });},
    async merge(domain,value){await transaction(async tx=>{
      guard();
      // These legacy server documents do not contain mutation receipts. An
      // ambiguous timeout must retry first, rather than replay on its own write.
      if((domain==='profile'||domain==='study')&&(await list(tx)).some(op=>op.domain===domain))return;
      await reconcile(tx,domain,parseSyncDocument(owner,domain,value));guard();
    });},
  };
  return {
    ...store,
    async enqueue(domain: SyncDomain,change: {operation:string;id:string;kind:string;revision:number}): Promise<SyncDocument> {
      return transaction(async tx=>{
        guard();
        const previous=await tx.getFirstAsync<SyncOperation>('SELECT * FROM outbox WHERE owner=? AND operation_id=?',owner,change.operation);
        const current=await row(tx,domain);
        if(!current?.projected_json || current.download_state!=='complete')throw new Error('Needs internet. Open this section once while online, then you can save offline.');
        const doc=parseSyncDocument(owner,domain,JSON.parse(current.projected_json));
        if(previous){if(canonical(JSON.parse(previous.payload_json))!==canonical(change))throw new Error('This retry has different data.');return doc;}
        if(doc.revision!==change.revision)throw new Error('Your local data changed. Reopen the editor and review your draft.');
        const queue=await list(tx);
        if(domain==='academics'&&change.kind==='archive'){
          const w={} as ArchiveWorkspace;
          for(const key of ['academics','planner','grading','study'] as const){
            const saved=await row(tx,key);
            if(!saved?.projected_json||saved.download_state!=='complete')throw new Error('Download all personal sections before reviewing archive or restore.');
            Object.assign(w,{[key]:parseSyncDocument(owner,key,JSON.parse(saved.projected_json))});
          }
          const archive=change as typeof change & {archived:boolean;review:unknown};
          if(canonical(archive.review)!==canonical(archiveVersions(w)))throw new Error('The impact preview changed. Review and confirm again.');
          if(archiveImpact(w,change.id,archive.archived,now()).conflicts.length)throw new Error('Resolve overlapping classes before restoring this course.');
        }
        if(queue.some(op=>op.domain===domain&&(op.state==='rejected'||op.state==='conflict')))throw new Error('Review pending sync changes before saving in this section.');
        const deps=queue.filter(op=>change.kind==='archive'||op.operation_kind==='archive'||op.domain===domain || (domain!=='academics'&&domain!=='profile'&&op.domain==='academics')).map(op=>op.operation_id);
        const op: SyncOperation={owner,domain,operation_id:change.operation,entity_id:change.id,operation_kind:change.kind,
          payload_version:1,payload_json:JSON.stringify(change),base_revision:doc.revision,base_document_json:JSON.stringify(doc),
          local_sequence:Math.max(0,...queue.map(o=>o.local_sequence))+1,dependencies_json:JSON.stringify(deps),
          state:'pending',attempts:0,next_retry_at:null,last_error:null};
        const projected=replayOperation(doc,op,domain==='academics'?doc as AcademicData:domain==='profile'||domain==='study'?parseAcademics(null,owner):await academics(tx),now());
        await tx.runAsync(`INSERT INTO outbox(owner,operation_id,domain,entity_id,operation_kind,payload_version,payload_json,
          base_revision,base_document_json,local_sequence,dependencies_json) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
          owner,op.operation_id,domain,op.entity_id,op.operation_kind,1,op.payload_json,doc.revision,op.base_document_json,op.local_sequence,op.dependencies_json);
        await tx.runAsync('UPDATE domain_documents SET projected_json=? WHERE owner=? AND domain=?',JSON.stringify(projected),owner,domain);
        if(domain==='profile')await tx.runAsync('UPDATE workspaces SET profile_json=? WHERE owner=?',JSON.stringify(projected),owner);
        guard();return projected;
      });
    },
    async resolve(operationId: string,choice:'local'|'remote',fresh: unknown) {
      await transaction(async tx=>{
        guard();const op=await tx.getFirstAsync<SyncOperation>('SELECT * FROM outbox WHERE owner=? AND operation_id=?',owner,operationId);
        if(!op || !['conflict','rejected'].includes(op.state))throw new Error('This review is no longer current.');
        const remote=parseSyncDocument(owner,op.domain,fresh);
        if(choice==='local'){
          if(op.operation_kind==='archive')throw new Error('Discard this outdated confirmation, then open a fresh archive or restore impact preview.');
          // Explicit review can recover a dependant after its parent was
          // discarded. Revalidate the intent and depend on remaining earlier
          // operations; never silently treat a discarded operation as accepted.
          const before=(await list(tx)).filter(item=>item.local_sequence<op.local_sequence &&
            (item.domain===op.domain || (op.domain!=='academics'&&item.domain==='academics')));
          await tx.runAsync('UPDATE outbox SET dependencies_json=? WHERE owner=? AND operation_id=?',JSON.stringify(before.map(item=>item.operation_id)),owner,op.operation_id);
          await replace(tx,op,remote);
        }
        else {
          await tx.runAsync('DELETE FROM outbox WHERE owner=? AND operation_id=?',owner,operationId);
          for(const child of await list(tx))if(dependencies(child).includes(operationId))
            await tx.runAsync("UPDATE outbox SET state='rejected',last_error='A required local change was discarded. Review this change.' WHERE owner=? AND operation_id=?",owner,child.operation_id);
          await tx.runAsync("UPDATE sync_conflicts SET state='resolved' WHERE owner=? AND operation_id=?",owner,operationId);
        }
        await reconcile(tx,op.domain,remote);guard();
      });
    },
    async pending(){return (await list()).length;},
  };
}
