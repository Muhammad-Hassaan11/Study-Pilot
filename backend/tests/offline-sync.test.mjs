import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
let db;const owner=randomUUID(),other=randomUUID(),legacy=randomUUID();
const rpc=(user,version,domain,id,change)=>db.transaction(async tx=>{
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
  await tx.exec('set local role authenticated');
  return (await tx.query('select public.mobile_offline_sync($1,$2,$3,$4::jsonb,$5) value',[version,domain,id,JSON.stringify(change),user])).rows[0].value;
});
before(async()=>{
  db=new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;
    create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  const dir=new URL('../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())await db.exec(await readFile(new URL(file,dir),'utf8'));
  for(const user of [owner,other,legacy]){
    await db.query('insert into auth.users values($1)',[user]);
    await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student','UTC')",[user]);
  }
  for(const user of [owner,other])await db.query("insert into auth.identities values($1,'google')",[user]);
});
after(async()=>{await db?.close();});
test('lost acknowledgement returns identical receipt after another write; payload reuse and legacy access rejected',async()=>{
  const operation=randomUUID();
  const change={operation,kind:'period',id:randomUUID(),revision:0,draft:{name:'Semester 1',start:'',end:''}};
  const first=await rpc(owner,1,'academics',operation,change);
  const secondId=randomUUID();
  await rpc(owner,1,'academics',secondId,{...change,operation:secondId,id:randomUUID(),revision:1,draft:{...change.draft,name:'Semester 2'}});
  assert.deepEqual(await rpc(owner,1,'academics',operation,change),first);
  assert.equal(first.document.revision,1);
  await assert.rejects(rpc(owner,1,'academics',operation,{...change,revision:2}),/different data/);
  await assert.rejects(rpc(legacy,1,'academics',operation,change),/Google/);
  await assert.rejects(rpc(owner,2,'academics',operation,change),/Unsupported/);
  await assert.rejects(rpc(owner,1,'academics',randomUUID(),change),/identity mismatch/);
  await assert.rejects(rpc(other,1,'academics',operation,{...change,owner}),/owner mismatch/);
  const own=await rpc(other,1,'academics',operation,change);
  assert.equal(own.owner,other);assert.equal(own.document.owner,other);
  await assert.rejects(db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[other]);await tx.exec('set local role authenticated');
    await tx.query('select public.mobile_offline_sync(1,$1,$2,$3::jsonb,$4)', ['academics',operation,JSON.stringify(change),owner]);
  }),/owner mismatch/);
});
test('failed mutation has no receipt; profile retry increments revision once',async()=>{
  const bad=randomUUID();
  await assert.rejects(rpc(owner,1,'academics',bad,{operation:bad,kind:'period',id:randomUUID(),revision:99,draft:{name:'Bad',start:'',end:''}}));
  assert.equal((await db.query('select count(*)::int n from public.mobile_sync_receipts where operation_id=$1',[bad])).rows[0].n,0);
  const operation=randomUUID();
  const payload={expected_revision:0,profile_name:'Student',profile_university:'',profile_timezone:'UTC',profile_appearance:'system'};
  const accepted=await rpc(owner,1,'profile',operation,payload);
  assert.deepEqual(await rpc(owner,1,'profile',operation,payload),accepted);
  assert.equal(accepted.document.revision,1);
});

test('Focus snapshot revisions advance and exact retries do not create duplicate credit',async()=>{
  const session=randomUUID(),start=randomUUID(),complete=randomUUID(),at=Date.now()-1600000;
  const payload={id:start,owner,sessionId:session,revision:0,kind:'start',at,session:{id:session,owner,courseId:null,courseName:'General study',setId:randomUUID(),ordinal:1,duration:1500,status:'running',active:0,resumed:at,expiry:at+1500000,finished:null,timezone:'UTC',revision:0,created:at,updated:at}};
  const first=await rpc(owner,1,'study',start,payload);
  assert.ok(first.document.syncRevision>=1);
  const done={id:complete,owner,sessionId:session,revision:0,kind:'complete',at:at+1500000};
  const last=await rpc(owner,1,'study',complete,done);
  assert.ok(last.document.syncRevision>first.document.syncRevision);
  assert.equal(last.document.credits.length,1);
  assert.deepEqual(await rpc(owner,1,'study',start,payload),first);
  assert.deepEqual(await rpc(owner,1,'study',complete,done),last);
  const canonical=(await db.query('select document from public.mobile_study where owner=$1',[owner])).rows[0].document;
  assert.equal(canonical.credits.length,1);assert.equal(canonical.syncRevision,last.document.syncRevision);
});
test('offline archive and restore preserve control validation and exact receipts',async()=>{
  const user=randomUUID(),period=randomUUID(),course=randomUUID();
  await db.query('insert into auth.users values($1)',[user]);await db.query("insert into auth.identities values($1,'google')",[user]);
  const save=async(change)=>{const operation=change.operation??randomUUID();return rpc(user,1,'academics',operation,{...change,operation});};
  await save({kind:'period',id:period,revision:0,draft:{name:'Fall',start:'',end:''}});
  await save({kind:'course',id:course,revision:1,draft:{periodId:period,name:'Math',credits:'3',code:'',color:''}});
  const archive={operation:randomUUID(),kind:'archive',id:course,revision:2,archived:true,review:{academics:2,planner:0,grading:0,study:0}};
  await assert.rejects(save({...archive,review:{...archive.review,planner:1}}),/impact changed/);
  const result=await save(archive);assert.equal(result.document.courses[0].archived,true);
  assert.deepEqual(await save(archive),result);assert.ok(result.document.receipts[archive.operation]);
  await assert.rejects(save({...archive,operation:randomUUID()}),/impact changed/);
  const restore=await save({...archive,operation:randomUUID(),revision:3,archived:false,review:{...archive.review,academics:3}});
  assert.equal(restore.document.courses[0].archived,false);assert.equal(restore.document.revision,4);
});

test('queued course and exam use existing validators; deleted IDs and direct receipt access stay denied',async()=>{
  const user=randomUUID(),period=randomUUID(),course=randomUUID(),exam=randomUUID();
  await db.query('insert into auth.users values($1)',[user]);
  await db.query("insert into auth.identities values($1,'google')",[user]);
  await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student','UTC')",[user]);
  const save=async(domain,change)=>{const operation=randomUUID();return rpc(user,1,domain,operation,{...change,operation});};
  await save('academics',{kind:'period',id:period,revision:0,draft:{name:'Fall',start:'',end:''}});
  await save('academics',{kind:'course',id:course,revision:1,draft:{periodId:period,name:'Math',credits:'3',code:'',color:''}});
  const saved=await save('planner',{kind:'deadline',id:exam,revision:0,draft:{title:'Math exam',courseId:course,type:'Exam',subtype:'',date:'2026-12-07',time:'17:00',timezone:'Asia/Karachi',fold:'',notes:'',reminders:[]}});
  assert.equal(saved.document.deadlines[0].type,'Exam');
  const completed=await save('planner',{kind:'complete',id:exam,revision:1,done:true});
  assert.equal(completed.document.deadlines[0].done,true);
  await db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);await tx.exec('set local role authenticated');
    const preview=(await tx.query("select public.mobile_controls_preview('course-delete',$1,'{}'::jsonb) value",[course])).rows[0].value;
    await tx.query("select public.mobile_controls_commit($1,$2,'DELETE')",[preview.token,randomUUID()]);
  });
  await assert.rejects(save('academics',{kind:'course',id:course,revision:3,draft:{periodId:period,name:'Zombie',credits:'3',code:'',color:''}}),/deleted|removed/i);
  await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query('select * from public.mobile_sync_receipts');}),/permission denied/);
});
