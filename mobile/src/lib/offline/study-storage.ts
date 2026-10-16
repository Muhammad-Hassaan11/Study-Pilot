import type { Operation, Study } from '../../features/study/model.ts';
import { studyDocument, type StudyChange } from './personal-domain.ts';
import type { SqlConnection, SqlTransaction } from './sql.ts';
import type { SyncOperation } from './sync-model.ts';

export type StoredStudy={data:Study;pending:Operation[];checked:number};
export async function readStudy(tx:SqlConnection,owner:string):Promise<StoredStudy|null>{
  const row=await tx.getFirstAsync<{projected_json:string;last_pulled_at:number}>("SELECT projected_json,last_pulled_at FROM domain_documents WHERE owner=? AND domain='study' AND download_state='complete'",owner);
  if(!row)return null;
  const data=studyDocument(JSON.parse(row.projected_json),owner);
  const pending=await tx.getAllAsync<SyncOperation>("SELECT * FROM outbox WHERE owner=? AND domain='study' ORDER BY local_sequence",owner);
  return {data,pending:pending.map(op=>(JSON.parse(op.payload_json) as StudyChange).study),
    checked:Math.max(row.last_pulled_at??0,...data.sessions.map(s=>s.updated),...pending.map(op=>(JSON.parse(op.payload_json) as StudyChange).study.at))};
}

// Preserve the original journal and operation IDs. Its data is already projected,
// so replaying the journal during import would award credit or apply pauses twice.
export async function importStudy(transaction:SqlTransaction,owner:string,raw:string|null,active:()=>boolean){
  return transaction(async tx=>{
    const guard=()=>{if(!active())throw new Error('Study account changed.');};guard();
    const exists=await tx.getFirstAsync("SELECT owner FROM legacy_imports WHERE owner=? AND source='focus-journal' AND source_version=1",owner);
    if(exists)return;
    const current=await readStudy(tx,owner);
    if(current&&raw)throw new Error('Focus migration needs review: both stores contain data. The original journal was kept.');
    if(raw){
      const value=JSON.parse(raw) as StoredStudy;
      const data=studyDocument(value.data,owner),ids=new Set<string>();
      if(!Number.isFinite(value.checked)||!Array.isArray(value.pending))throw new Error('Saved Focus journal is invalid.');
      for(const op of value.pending){
        if(!op||op.owner!==owner||typeof op.id!=='string'||!op.id||ids.has(op.id)||typeof op.sessionId!=='string'||!Number.isSafeInteger(op.revision)||op.revision<0||!Number.isFinite(op.at)||!['start','pause','resume','end','complete','preferences'].includes(op.kind))throw new Error('Saved Focus operation is invalid.');
        ids.add(op.id);
      }
      await tx.runAsync(`INSERT INTO domain_documents(owner,domain,schema_version,base_json,base_revision,projected_json,last_pulled_at,download_state)
        VALUES(?,'study',1,?,?,?,?, 'complete')`,owner,JSON.stringify(data),data.revision,JSON.stringify(data),value.checked);
      const earlier=await tx.getAllAsync<SyncOperation>('SELECT * FROM outbox WHERE owner=? ORDER BY local_sequence',owner);
      let sequence=Math.max(0,...earlier.map(op=>op.local_sequence));
      const dependencies=earlier.filter(op=>op.domain==='academics').map(op=>op.operation_id);
      for(const op of value.pending){
        const change:StudyChange={operation:op.id,id:op.sessionId,kind:op.kind,revision:data.revision,study:op};
        await tx.runAsync(`INSERT INTO outbox(owner,operation_id,domain,entity_id,operation_kind,payload_version,payload_json,base_revision,local_sequence,dependencies_json)
          VALUES(?,?,'study',?,?,1,?,?,?,?)`,owner,op.id,op.sessionId,op.kind,JSON.stringify(change),data.revision,++sequence,JSON.stringify(dependencies));
        dependencies.push(op.id);
      }
    }
    await tx.runAsync("INSERT INTO legacy_imports(owner,source,source_version,imported_at) VALUES(?,'focus-journal',1,?)",owner,Date.now());
    guard();
  });
}
