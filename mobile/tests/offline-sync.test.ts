import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { CREATE_SCHEMA_V1, CREATE_SCHEMA_V2 } from '../src/lib/offline/schema.ts';
import { createSqlSyncStore } from '../src/lib/offline/sync-store.ts';
import { assertLogin, createSyncWorker, loginAccess, SyncError, type SyncState, type SyncDomain, type SyncOperation } from '../src/lib/offline/sync-model.ts';
import { plannerFailing, recordFailing } from '../src/lib/offline/sync-retry.ts';
import { syncNow } from '../src/lib/offline/unsynced.ts';
import { parseSyncDocument, replayOperation, type SyncDocument } from '../src/lib/offline/sync-domain.ts';
import type { SqlConnection, SqlTransaction } from '../src/lib/offline/sql.ts';
import { applyChange, emptyAcademics, type AcademicData } from '../src/features/courses/model.ts';
import { emptyPlanner } from '../src/features/planner/model.ts';
import { emptyGrading, exampleRules, courseCalculation } from '../src/features/grading/model.ts';
import { emptyStudy,applyOperation,DURATION,type Operation } from '../src/features/study/model.ts';
import { importStudy,readStudy } from '../src/lib/offline/study-storage.ts';
import { assertOwnerCanClear,purgeOwner } from '../src/lib/offline/cleanup.ts';
import { newProfile } from '../src/features/foundation/model.ts';
import { profileDocument,studyDocument } from '../src/lib/offline/personal-domain.ts';

const owner='student', now=Date.parse('2026-10-06T04:35:00Z');
const period=(revision=0,operation='p1',id='fall')=>({kind:'period' as const,id,operation,revision,draft:{name:id,start:'2026-10-01',end:'2026-12-31'}});
const course=(revision=1,operation='c1')=>({kind:'course' as const,id:'math',operation,revision,draft:{periodId:'fall',name:'Math',code:'',credits:'3',color:''}});
const deadline=(revision=0,operation='d1')=>({kind:'deadline' as const,id:'task',operation,revision,draft:{title:'Exam',courseId:'math',type:'Exam' as const,subtype:'',date:'2026-10-07',time:'17:00',timezone:'Asia/Karachi',fold:'' as const,notes:'',reminders:[180]}});
async function setup(file=':memory:'){
  let db=new DatabaseSync(file),active=true,failWrite=false;
  db.exec('PRAGMA foreign_keys=ON');db.exec(CREATE_SCHEMA_V1);db.exec(CREATE_SCHEMA_V2);
  db.prepare('INSERT INTO workspaces(owner) VALUES(?)').run(owner);
  const read:SqlConnection={
    async execAsync(sql){db.exec(sql);},
    async runAsync(sql,...args){if(failWrite&&sql.startsWith('UPDATE domain_documents'))throw new Error('disk full');return db.prepare(sql).run(...args);},
    async getFirstAsync<T>(sql:string,...args:(string|number|null)[]){return (db.prepare(sql).get(...args)??null) as T|null;},
    async getAllAsync<T>(sql:string,...args:(string|number|null)[]){return db.prepare(sql).all(...args) as T[];},
  };
  const transaction:SqlTransaction=async work=>{db.exec('BEGIN IMMEDIATE');try{const result=await work(read);db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}};
  const store=createSqlSyncStore({owner,read,transaction,active:()=>active,uuid:randomUUID,now:()=>now});
  const remote:Record<SyncDomain,SyncDocument>={academics:emptyAcademics(owner),planner:emptyPlanner(owner),grading:emptyGrading(owner),profile:profileDocument(newProfile(owner),owner),study:studyDocument(emptyStudy(owner),owner)};
  for(const domain of ['academics','planner','grading','profile','study'] as const)await store.merge(domain,remote[domain]);
  return {store,remote,read,transaction,close:()=>db.close(),setActive:(value:boolean)=>{active=value;},fail:()=>{failWrite=true;},
    reopen:()=>{db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');},
    doc:async(domain:SyncDomain)=>JSON.parse((await read.getFirstAsync<{projected_json:string}>('SELECT projected_json FROM domain_documents WHERE owner=? AND domain=?',owner,domain))!.projected_json),
  };
}
function server(h:Awaited<ReturnType<typeof setup>>){
  const receipts=new Map<string,unknown>(),sent:string[]=[];
  const transport={access:async()=> 'online' as const,
    async push(op:SyncOperation){sent.push(op.operation_id);if(receipts.has(op.operation_id))return receipts.get(op.operation_id);
      if(JSON.parse(op.payload_json).revision!==h.remote[op.domain].revision)throw new SyncError('40001','Changed elsewhere');
      h.remote[op.domain]=replayOperation(h.remote[op.domain],op,h.remote.academics as AcademicData,now);
      const result={protocolVersion:1,owner,operationId:op.operation_id,domain:op.domain,document:h.remote[op.domain]};receipts.set(op.operation_id,result);return result;
    },
    pull:async(domain:SyncDomain)=>h.remote[domain],
  };
  return {transport,sent,receipts};
}

test('profile projection survives a refresh after lost acknowledgement; retry changes revision once',async()=>{
  const h=await setup();try{
    const draft={name:'Offline student',university:'Campus',timezone:'Asia/Karachi',appearance:'dark' as const};
    await h.store.enqueue('profile',{operation:'profile-1',id:owner,kind:'profile',revision:0,draft});
    const s=server(h),op=(await h.store.list())[0];
    const response=await s.transport.push(op);
    await h.store.merge('profile',h.remote.profile);
    assert.equal((await h.doc('profile')).revision,1);
    assert.equal((await h.doc('profile')).name,draft.name);
    const cached=await h.read.getFirstAsync<{profile_json:string}>('SELECT profile_json FROM workspaces WHERE owner=?',owner);
    assert.equal(JSON.parse(cached!.profile_json).appearance,'dark');
    assert.deepEqual(await s.transport.push(op),response);
    const worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});
    await worker.run();assert.equal((await h.store.list()).length,0);assert.equal((await h.doc('profile')).revision,1);
  }finally{h.close();}
});
const focusStart=():Operation=>({id:'focus-start',owner,sessionId:'session',revision:0,kind:'start',at:now,
  session:{id:'session',owner,courseId:null,courseName:'General',setId:'set',ordinal:1,duration:DURATION,status:'running',active:0,resumed:now,expiry:now+DURATION*1000,finished:null,timezone:'UTC',revision:0,created:now,updated:now}});
test('Focus journal migrates once with original IDs and credit, survives reopen and retries exactly',async()=>{
  const file=join(tmpdir(),`studypilot-focus-${randomUUID()}.db`),h=await setup(file);
  try{
    await h.read.runAsync("DELETE FROM domain_documents WHERE owner=? AND domain='study'",owner);
    const start=focusStart(),complete:Operation={id:'focus-complete',owner,sessionId:start.sessionId,revision:0,kind:'complete',at:now+DURATION*1000};
    const data=applyOperation(applyOperation(emptyStudy(owner),start),complete);
    const raw=JSON.stringify({data,pending:[start,complete],checked:complete.at});
    await importStudy(h.transaction,owner,raw,()=>true);
    await importStudy(h.transaction,owner,raw,()=>true);h.reopen();
    const saved=await readStudy(h.read,owner);
    assert.deepEqual(saved!.pending.map(op=>op.id),[start.id,complete.id]);assert.equal(saved!.data.credits.length,1);
    // Focus uses per-session revisions on the server, not the outer snapshot revision.
    const receipts=new Map<string,unknown>();
    const transport={access:async()=> 'online' as const,pull:async(d:SyncDomain)=>h.remote[d],push:async(op:SyncOperation)=>{
      if(receipts.has(op.operation_id))return receipts.get(op.operation_id);
      h.remote.study=replayOperation(h.remote.study,op,h.remote.academics as AcademicData,complete.at);
      const result={protocolVersion:1,owner,operationId:op.operation_id,domain:op.domain,document:h.remote.study};receipts.set(op.operation_id,result);return result;
    }};
    const worker=createSyncWorker({owner,store:h.store,transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>complete.at});
    await worker.run();assert.equal((await h.store.list()).length,0);assert.equal((await h.doc('study')).credits.length,1);assert.equal(receipts.size,2);
  }finally{h.close();unlinkSync(file);}
});
test('invalid or interrupted Focus import rolls back without dropping the original journal',async()=>{
  const h=await setup();try{
    await h.read.runAsync("DELETE FROM domain_documents WHERE owner=? AND domain='study'",owner);
    const raw=JSON.stringify({data:emptyStudy(owner),pending:[{...focusStart(),owner:'other'}],checked:now});
    await assert.rejects(importStudy(h.transaction,owner,raw,()=>true),/invalid/);
    assert.equal(await readStudy(h.read,owner),null);assert.equal((await h.store.list()).length,0);
    await assert.rejects(importStudy(h.transaction,owner,null,()=>false),/account changed/);
    assert.equal(await h.read.getFirstAsync('SELECT * FROM legacy_imports WHERE owner=?',owner),null);
  }finally{h.close();}
});
test('sign-out refuses a new pending save, explicit discard cascades only the selected owner',async()=>{
  const h=await setup();try{
    await h.store.enqueue('academics',period());
    await h.read.runAsync("INSERT INTO workspaces(owner) VALUES('other')");
    await assert.rejects(h.transaction(tx=>assertOwnerCanClear(tx,owner,false)),/Pending changes/);
    await assert.rejects(h.transaction(tx=>purgeOwner(tx,owner,false)),/Pending changes/);
    assert.equal((await h.store.list()).length,1);
    await h.transaction(tx=>purgeOwner(tx,owner,true));
    assert.equal((await h.store.list()).length,0);
    assert.equal(await h.read.getFirstAsync('SELECT * FROM domain_documents WHERE owner=?',owner),null);
    assert.ok(await h.read.getFirstAsync("SELECT * FROM workspaces WHERE owner='other'"));
    await h.transaction(tx=>purgeOwner(tx,owner,true));
  }finally{h.close();}
});
test('offline archive requires a current impact preview and follows pending dependent changes',async()=>{
  const h=await setup();try{
    await h.store.enqueue('academics',period());await h.store.enqueue('academics',course());
    await h.store.enqueue('planner',deadline());
    const change={operation:'archive-1',kind:'archive',id:'math',revision:2,archived:true,review:{academics:2,planner:1,grading:0,study:0}};
    await assert.rejects(h.store.enqueue('academics',{...change,review:{...change.review,planner:0}}),/preview changed/);
    await h.store.enqueue('academics',change);
    assert.equal((await h.doc('academics')).courses[0].archived,true);
    assert.deepEqual(JSON.parse((await h.store.list()).at(-1)!.dependencies_json),['p1','c1','d1']);
    const s=server(h),worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});
    await worker.run();assert.deepEqual(s.sent,['p1','c1','d1','archive-1']);assert.equal((await h.store.list()).length,0);
    await h.store.enqueue('academics',{...change,operation:'restore-1',revision:3,archived:false,review:{...change.review,academics:3}});
    assert.equal((await h.doc('academics')).courses[0].archived,false);
  }finally{h.close();}
});

test('local transaction rolls back projection AND outbox on disk failure; stale owner cannot write',async()=>{
  const h=await setup();try{h.fail();await assert.rejects(h.store.enqueue('academics',period()),/disk full/);assert.equal((await h.store.list()).length,0);assert.equal((await h.doc('academics')).revision,0);
    h.setActive(false);await assert.rejects(h.store.enqueue('academics',period()),/Account changed/);
  }finally{h.close();}
});
test('offline course + dependent exam survive reopen, sync in order and complete once',async()=>{
  const file=join(tmpdir(),`studypilot-sync-${randomUUID()}.db`),h=await setup(file);
  try{await h.store.enqueue('academics',period());await h.store.enqueue('academics',course());await h.store.enqueue('planner',deadline());h.reopen();
    assert.equal((await h.doc('planner')).deadlines[0].title,'Exam');
    const s=server(h),worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});
    await worker.run();assert.deepEqual(s.sent,['p1','c1','d1']);assert.equal((await h.store.list()).length,0);assert.equal((await h.doc('planner')).deadlines.length,1);
    await h.store.enqueue('planner',{kind:'complete',operation:'done',id:'task',revision:1,done:true});await worker.run();assert.equal((await h.doc('planner')).deadlines[0].done,true);
    assert.equal(s.receipts.size,4);
  }finally{h.close();unlinkSync(file);}
});
test('offline grading follows an unsynced course and preserves exact marks and rule versions',async()=>{
  const file=join(tmpdir(),`studypilot-grading-${randomUUID()}.db`),h=await setup(file);
  try{
    await h.store.enqueue('academics',period());
    await h.store.enqueue('academics',course());
    await h.store.enqueue('grading',{kind:'rule',id:'scale',operation:'rule-1',revision:0,draft:exampleRules(),applyTo:['math']});
    await h.store.enqueue('grading',{kind:'course',id:'math',operation:'marks-1',revision:1,draft:{
      ruleId:'scale',unsupported:false,target:{kind:'raw',value:'80'},assessments:[
        {id:'quiz',title:'Quiz',type:'Quiz',maximum:'20',weight:'40',score:'18',increment:'1'},
        {id:'final',title:'Final',type:'Final exam',maximum:'100',weight:'60',score:'',increment:'1'},
      ],
    }});
    h.reopen();
    const cached=await h.doc('grading');
    assert.equal(cached.rules[0].version,1);
    assert.equal(courseCalculation(cached.courses.math,cached.rules).earned.fixed(),'36.00');
    const s=server(h),worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});
    await worker.run();
    assert.deepEqual(s.sent,['p1','c1','rule-1','marks-1']);
    assert.equal((await h.store.list()).length,0);
    assert.equal((h.remote.grading as ReturnType<typeof emptyGrading>).rules[0].version,1);
  }finally{h.close();unlinkSync(file);}
});
test('offline attendance correction keeps a dated occurrence and syncs in order',async()=>{
  const file=join(tmpdir(),`studypilot-attendance-${randomUUID()}.db`),h=await setup(file);
  try{
    await h.store.enqueue('academics',period());await h.store.enqueue('academics',course());
    await h.store.enqueue('planner',{kind:'class',id:'series',operation:'class-1',revision:0,from:'2026-10-01',draft:{
      courseId:'math',periodId:'fall',days:[1],start:'10:00',end:'11:30',timezone:'UTC',room:'',fold:'',cancelled:false,
    }});
    await h.store.enqueue('planner',{kind:'attendance',id:'series',operation:'attend-1',revision:1,date:'2026-10-05',status:'Missed'});
    await h.store.enqueue('planner',{kind:'attendance',id:'series',operation:'correct-1',revision:2,date:'2026-10-05',status:'Attended'});
    h.reopen();
    assert.equal((await h.doc('planner')).attendance['series:2026-10-05'].status,'Attended');
    const s=server(h);await createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now}).run();
    assert.deepEqual(s.sent,['p1','c1','class-1','attend-1','correct-1']);
    assert.equal((h.remote.planner as ReturnType<typeof emptyPlanner>).attendance?.['series:2026-10-05'].revision,2);
    assert.equal((await h.store.list()).length,0);
  }finally{h.close();unlinkSync(file);}
});
test('lost server acknowledgement retries immutable ID after restart; pulls preserve the dependent edit',async()=>{
  const h=await setup();try{await h.store.enqueue('academics',period());await h.store.enqueue('academics',course());const s=server(h),push=s.transport.push;let lose=true,clock=now;const states:SyncState[]=[];
    s.transport.push=async op=>{const result=await push(op);if(lose){lose=false;throw new Error('timeout after commit');}return result;};
    const make=()=>createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>clock,publish:s=>states.push(s)});
    await make().run();assert.equal((await h.store.list()).length,2);assert.equal((await h.doc('academics')).courses.length,1);assert.equal(states.at(-1)?.retryAt,now+5000);
    clock+=5000;await make().run();assert.deepEqual(s.sent,['p1','p1','c1']);assert.equal(s.receipts.size,2);assert.equal((await h.store.list()).length,0);
  }finally{h.close();}
});
test('unrelated edit rebases with a new ID and rewires dependants; same-record conflict needs review',async()=>{
  const h=await setup();try{await h.store.enqueue('academics',period());await h.store.enqueue('academics',course());const s=server(h);
    h.remote.academics=applyChange(emptyAcademics(owner),period(0,'other','spring'));
    const worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});await worker.run();
    assert.equal((await h.store.list()).length,0);assert.equal((await h.doc('academics')).periods.length,2);assert.notEqual(s.sent[1],'p1');
    const doc=await h.doc('academics');await h.store.enqueue('academics',{...course(doc.revision,'mine'),draft:{...course().draft,name:'Local'}});
    h.remote.academics=applyChange(h.remote.academics as AcademicData,{...course(doc.revision,'theirs'),draft:{...course().draft,name:'Cloud'}});
    await worker.run();assert.equal((await h.store.list())[0].state,'conflict');
    const conflict=await h.read.getFirstAsync<{base_json:string;local_json:string;remote_json:string}>('SELECT * FROM sync_conflicts WHERE owner=?',owner);
    assert.ok(conflict?.base_json);assert.match(conflict!.local_json,/Local/);assert.match(conflict!.remote_json,/Cloud/);
    await h.store.resolve('mine','local',h.remote.academics);await worker.run();assert.equal((await h.doc('academics')).courses[0].name,'Local');assert.equal((await h.store.list()).length,0);
    assert.equal((await h.read.getFirstAsync<{state:string}>('SELECT state FROM sync_conflicts WHERE operation_id=?','mine'))?.state,'resolved');
  }finally{h.close();}
});
test('discarded parent leaves child reviewable; explicit reapply removes dead dependency without hot polling',async()=>{
  const h=await setup();try{await h.store.enqueue('academics',period());await h.store.enqueue('academics',period(1,'p2','spring'));let queue=await h.store.list();await h.store.fail(queue[0],'rejected','invalid');
    const s=server(h),states:SyncState[]=[];const worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now,publish:s=>states.push(s)});
    await worker.run();assert.equal(states.at(-1)?.retryAt,undefined);assert.equal(s.sent.length,0);
    await h.store.resolve('p1','remote',h.remote.academics);queue=await h.store.list();assert.equal(queue[0].state,'rejected');
    await h.store.resolve('p2','local',h.remote.academics);await worker.run();assert.equal((await h.store.list()).length,0);assert.equal((await h.doc('academics')).periods[0].id,'spring');
  }finally{h.close();}
});
test('missing protocol, unsupported payload and delayed response after owner change keep local intent',async()=>{
  const h=await setup();try{await h.store.enqueue('academics',period());const s=server(h),states:SyncState[]=[];
    s.transport.push=async()=>{throw new SyncError('PGRST202','Function not installed');};
    const make=()=>createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now,publish:s=>states.push(s)});
    await make().run();assert.equal(states.at(-1)?.status,'protocol');assert.equal((await h.store.list()).length,1);
    await h.read.runAsync('UPDATE outbox SET payload_version=2');await make().run();assert.equal(states.at(-1)?.status,'protocol');
    await h.read.runAsync('UPDATE outbox SET payload_version=1');const real=server(h);s.transport.push=async op=>{const value=await real.transport.push(op);h.setActive(false);return value;};
    await make().run();assert.equal(states.at(-1)?.status,'auth');assert.equal((await h.store.list()).length,1);assert.equal((await h.store.accepted()).size,0);
  }finally{h.close();}
});

test('delayed accepted snapshot cannot resurrect a record deleted by a newer pull',async()=>{
  const h=await setup();try{
    const initial=applyChange(applyChange(emptyAcademics(owner),period()),course());
    h.remote.academics=initial;await h.store.merge('academics',initial);
    await h.store.enqueue('academics',{...course(2,'edit'),draft:{...course().draft,name:'Edited'}});
    const op=(await h.store.list())[0],accepted=replayOperation(initial,op,initial,now);
    // Another device deleted the course after accepting our edit. Its higher
    // revision is already local when the lost-response receipt finally arrives.
    const deleted={...accepted,revision:4,courses:[]};
    await h.store.merge('academics',deleted);
    await h.store.acknowledge(op,accepted);
    assert.equal((await h.doc('academics')).courses.length,0);
    assert.equal((await h.doc('academics')).revision,4);
    assert.equal((await h.store.list()).length,0);
  }finally{h.close();}
});

test('simultaneous foreground/manual runs share one worker and cancellation ignores late acceptance',async()=>{
  const h=await setup();try{await h.store.enqueue('academics',period());const s=server(h);let release!:()=>void,entered!:()=>void;
    const started=new Promise<void>(resolve=>{entered=resolve;}),gate=new Promise<void>(resolve=>{release=resolve;}),push=s.transport.push;
    s.transport.push=async op=>{entered();await gate;return push(op);};
    const worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});
    const first=worker.run(),second=worker.run();assert.equal(first,second);await started;worker.stop();release();await first;
    assert.equal(s.sent.length,1);assert.equal((await h.store.list()).length,1);
  }finally{h.close();}
});

test('v2 upgrade preserves existing pending operations and conflict history',()=>{
  const db=new DatabaseSync(':memory:');try{
    db.exec('PRAGMA foreign_keys=ON');db.exec(CREATE_SCHEMA_V1);
    db.prepare('INSERT INTO workspaces(owner) VALUES(?)').run(owner);
    db.prepare('INSERT INTO outbox(owner,operation_id,domain,entity_id,operation_kind,payload_version,payload_json,local_sequence) VALUES(?,?,?,?,?,?,?,?)').run(owner,'op','academics','course','course',1,'{}',1);
    db.prepare('INSERT INTO sync_conflicts(owner,conflict_id,operation_id,domain,local_json,reason) VALUES(?,?,?,?,?,?)').run(owner,'conflict','op','academics','{}','review');
    db.exec('BEGIN');db.exec(CREATE_SCHEMA_V2);db.exec('COMMIT');
    assert.equal(db.prepare('SELECT count(*) AS n FROM outbox').get()?.n,1);
    db.prepare('DELETE FROM outbox WHERE owner=?').run(owner);
    assert.equal(db.prepare('SELECT count(*) AS n FROM sync_conflicts').get()?.n,1);
    db.prepare('DELETE FROM workspaces WHERE owner=?').run(owner);
    assert.equal(db.prepare('SELECT count(*) AS n FROM sync_conflicts').get()?.n,0);
  }finally{db.close();}
});

 test('reconnect and server repair drain saved changes without review',async()=>{
  const h=await setup();
  try {
    await h.store.enqueue('academics',period());
    const s=server(h),states:SyncState[]=[];
    let online=false,installed=false,clock=now;
    const transport={...s.transport,
      access:async()=>online?'online' as const:'offline' as const,
      push:async(op:SyncOperation)=>{if(!installed)throw new SyncError('PGRST202','Function not installed');return s.transport.push(op);},
    };
    const worker=createSyncWorker({owner,store:h.store,transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>clock,publish:s=>states.push(s)});
    await worker.run();assert.equal(states.at(-1)?.status,'offline');
    online=true;await worker.run();assert.equal(states.at(-1)?.status,'protocol');
    assert.equal(states.at(-1)?.retryAt,now+60_000);
    assert.equal((await h.store.list())[0].state,'pending');
    installed=true;clock=states.at(-1)!.retryAt!;
    await worker.run();assert.equal(states.at(-1)?.status,'synced');
    assert.equal((await h.store.list()).length,0);assert.equal(s.receipts.size,1);
  }finally{h.close();}
});

test('a change that could not be sent waits 5 s, 30 s, then 2 minutes; coming back online tries once at once',async()=>{
  const h=await setup();try{
    await h.store.enqueue('academics',period());
    const s=server(h),push=s.transport.push,states:SyncState[]=[];let down=true,clock=now,tries=0;
    s.transport.push=async op=>{tries++;if(down)throw new SyncError('NETWORK','down');return push(op);};
    const worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>clock,publish:state=>states.push(state)});
    for(const wait of [5000,30000,120000,120000]){
      await worker.run();assert.equal((await h.store.list())[0].next_retry_at,clock+wait);
      const before=tries;await worker.run();assert.equal(tries,before,'not due yet');
      clock+=wait;
    }
    await worker.run();const before=tries;
    await worker.run(true);assert.equal(tries,before+1,'one immediate attempt, not a loop');
    down=false;await worker.run(true);
    assert.equal((await h.store.list()).length,0);assert.equal(states.at(-1)?.status,'synced');
  }finally{h.close();}
});
test('a failing download backs off the same way and starts over after a success',async()=>{
  const h=await setup();try{
    await h.store.enqueue('academics',period());
    const s=server(h),pull=s.transport.pull,states:SyncState[]=[];let down=true;
    s.transport.pull=async d=>{if(down)throw new SyncError('NETWORK','down');return pull(d);};
    const worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now,publish:state=>states.push(state)});
    const waits:number[]=[];
    for(const op of ['p1','p2','p3','p4']){if(op!=='p1')await h.store.enqueue('academics',period((await h.doc('academics')).revision,op,op));await worker.run();waits.push(states.at(-1)!.retryAt!-now);}
    assert.deepEqual(waits,[5000,30000,120000,120000]);
    await h.store.enqueue('academics',period((await h.doc('academics')).revision,'p5','p5'));
    down=false;await worker.run();assert.equal(states.at(-1)?.status,'synced');
    down=true;await h.store.enqueue('academics',period((await h.doc('academics')).revision,'p6','p6'));await worker.run();
    assert.equal(states.at(-1)!.retryAt!-now,5000);
  }finally{h.close();}
});

test('a login that cannot be renewed for lack of an answer plans a quiet retry instead of "Sign in again"',async()=>{
  const h=await setup();try{
    await h.store.enqueue('academics',period());
    const s=server(h),states:SyncState[]=[];let clock=now,answer=false;
    const access=()=>loginAccess(async()=>assertLogin(owner,answer?{user:{id:owner},expires_at:clock/1000+60}:null,answer?null:{name:'AuthRetryableFetchError',message:'Network request failed'},clock));
    const worker=createSyncWorker({owner,store:h.store,transport:{...s.transport,access},validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>clock,publish:state=>states.push(state)});
    await worker.run();assert.equal(states.at(-1)?.status,'error');assert.equal(states.at(-1)?.retryAt,now+5000);
    answer=true;clock+=5000;await worker.run();assert.equal(states.at(-1)?.status,'synced');assert.deepEqual(s.sent,['p1']);
  }finally{h.close();}
});
test('a change stuck since before a restart keeps its first failure time; an empty queue clears it',async()=>{
  const file=join(tmpdir(),`studypilot-stuck-${randomUUID()}.db`),h=await setup(file);
  try{
    await h.store.enqueue('academics',period());
    const saved=new Map<string,string>(),storage={getItem:async(k:string)=>saved.get(k)??null,setItem:async(k:string,v:string)=>{saved.set(k,v);},removeItem:async(k:string)=>{saved.delete(k);}};
    const s=server(h);let online=false,clock=now;
    const launch=async()=>{
      // As on the phone: each start first publishes the resting state, then the worker's own states.
      const states:SyncState[]=[{status:'idle',pending:0}];
      const worker=createSyncWorker({owner,store:h.store,transport:{...s.transport,access:async()=>online?'online' as const:'offline' as const},validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>clock,publish:state=>states.push(state)});
      await worker.run();for(const state of states)await recordFailing(storage,'k',plannerFailing(state),clock);
    };
    await launch();assert.equal(saved.get('k'),String(now));
    h.reopen();clock+=3*24*60*60_000;await launch();assert.equal(saved.get('k'),String(now));
    online=true;await launch();assert.equal(saved.size,0);
    saved.set('k','1');await launch();assert.equal(saved.size,0,'an empty queue also clears an old time');
  }finally{h.close();unlinkSync(file);}
});
test('Sync now sends a change that is still waiting for its next try',async()=>{
  const h=await setup();try{
    await h.store.enqueue('academics',period());await h.store.fail((await h.store.list())[0],'retry','down',now+120_000);
    const s=server(h),worker=createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now});
    await worker.run();assert.equal((await h.store.list()).length,1,'a plain request leaves it waiting');
    await syncNow(owner,(_owner,retryNow)=>worker.run(retryNow),[]);assert.equal((await h.store.list()).length,0);
  }finally{h.close();}
});
test('role changes made offline: replay, an old queue and cache, and changes from another device',async()=>{
  const plain={name:'Student A',university:'',timezone:'UTC',appearance:'system' as const},details={degree:null,semester:null,bio:null};
  const answers={role:'teacher' as const,roleContext:'university',interests:['money'],onboarded:true};
  const change=(operation:string,revision:number,draft:object)=>({operation,id:owner,kind:'profile',revision,draft});
  const start=async(remote:object)=>{
    const h=await setup(),s=server(h);h.remote.profile=profileDocument({...newProfile(owner),...remote},owner);await h.store.merge('profile',h.remote.profile);
    return {h,s,worker:createSyncWorker({owner,store:h.store,transport:s.transport,validate:(d,v)=>parseSyncDocument(owner,d,v),now:()=>now})};
  };
  const elsewhere=(h:Awaited<ReturnType<typeof setup>>,next:object)=>{h.remote.profile=profileDocument({...h.remote.profile,...next,revision:h.remote.profile.revision+1},owner);};
  // The answers are on the phone at once and reach the server later, once.
  {const {h,worker}=await start({onboarded:false});try{
    assert.equal((await h.doc('profile')).onboarded,false);
    await h.store.enqueue('profile',change('steps',0,{...plain,...details,...answers}));
    const local=await h.doc('profile');assert.deepEqual([local.role,local.roleContext,local.interests,local.onboarded],['teacher','university',['money'],true]);
    await worker.run();const p=h.remote.profile as ReturnType<typeof profileDocument>;
    assert.deepEqual([p.role,p.onboarded,p.revision],['teacher',true,1]);assert.equal((await h.store.list()).length,0);
  }finally{h.close();}}
  // A change queued before this version, on a profile saved before it, keeps the role.
  {const {h,worker}=await start({});try{
    const old=await h.doc('profile');for(const key of ['role','roleContext','interests','onboarded'])delete old[key];
    await h.read.runAsync("UPDATE domain_documents SET base_json=?,projected_json=? WHERE owner=? AND domain='profile'",JSON.stringify(old),JSON.stringify(old),owner);
    await h.store.enqueue('profile',change('old',0,plain));
    elsewhere(h,{role:'teacher',bio:'From the tablet'});
    await worker.run();const p=h.remote.profile as ReturnType<typeof profileDocument>;
    assert.deepEqual([p.name,p.role,p.bio,p.onboarded],['Student A','teacher','From the tablet',true]);
  }finally{h.close();}}
  // Something this change would overwrite was changed on another device: it waits for a review.
  for(const other of [{role:'professional'},{roleContext:'school'},{interests:['topic-ai']},{bio:'From the tablet'},{degree:'BS CS'},{semester:3}]){
    const {h,worker}=await start({role:'student'});try{
      await h.store.enqueue('profile',change('mine',0,{...plain,...details,role:'teacher',roleContext:'university',interests:[]}));
      elsewhere(h,other);await worker.run();
      assert.equal((await h.store.list())[0].state,'conflict',JSON.stringify(other));
      assert.equal((h.remote.profile as ReturnType<typeof profileDocument>).name,'');
    }finally{h.close();}
  }
  // An edit of the name does not touch the role, so a role changed elsewhere is kept without a review.
  {const {h,worker}=await start({role:'student'});try{
    await h.store.enqueue('profile',change('name',0,{...plain,...details}));
    elsewhere(h,{role:'teacher'});await worker.run();
    const p=h.remote.profile as ReturnType<typeof profileDocument>;assert.deepEqual([p.name,p.role],['Student A','teacher']);
    assert.equal((await h.store.list()).length,0);
  }finally{h.close();}}
});
