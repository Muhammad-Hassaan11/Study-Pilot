import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

let db;
const users=Array.from({length:12},()=>randomUUID());
const rpc=async(user,action,args={})=>db.transaction(async tx=>{
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user??'']);
  await tx.exec('set local role authenticated');
  return (await tx.query('select public.mobile_rooms_api($1,$2::jsonb) value',[action,JSON.stringify(args)])).rows[0].value;
});
const create=(user=users[0],overrides={})=>rpc(user,'create',{id:randomUUID(),operation:randomUUID(),name:'Campus Sustainability',subject:'Environmental Studies',due:'2099-10-09T12:00:00Z',timezone:'Asia/Karachi',...overrides});
const addTask=(room,overrides={})=>({room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,title:'Write introduction',due:'2099-10-08T12:00:00Z',timezone:'Asia/Karachi',owner:users[1],status:'To do',...overrides});
before(async()=>{
  db=new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.seed_test_google() returns trigger language plpgsql as $$ begin insert into auth.identities values(new.id,'google');return new;end;$$;create trigger test_google after insert on auth.users for each row execute function auth.seed_test_google();
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth,public to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  for(const file of ['202610070001_foundation.sql','202610080005_mobile_rooms.sql','202610090001_mobile_collaboration.sql','202610090002_mobile_reports.sql','202610090003_mobile_files.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
  for(const [i,user] of users.entries()){
    await db.query('insert into auth.users values($1)',[user]);
    await db.query('insert into public.student_profiles(id,display_name) values($1,$2)',[user,i===11?'':`Student ${i}`]);
  }
});
after(async()=>{await db?.close();});
const collaboration=async(user,action,args={})=>db.transaction(async tx=>{
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user??'']);
  await tx.exec('set local role authenticated');
  return (await tx.query('select public.mobile_collaboration_api($1,$2::jsonb) value',[action,JSON.stringify(args)])).rows[0].value;
});
test('chat retries, stable pagination, pin deduplication and private reference authorization',async()=>{
 const room=await create(),other=await create(),actor=users[0];
 const send={room:room.id,id:randomUUID(),operation:randomUUID(),body:'Let us practise Thursday at 6'};
 assert.equal((await collaboration(actor,'send',send)).id,(await collaboration(actor,'send',send)).id);
 assert.equal((await collaboration(actor,'reminders',{room:room.id})).length,0);
 await assert.rejects(collaboration(actor,'send',{...send,body:'changed'}),/Retry changed/);
 await assert.rejects(collaboration(actor,'send',{...send,id:randomUUID(),operation:randomUUID(),body:'  '}),/check constraint/);
 await assert.rejects(collaboration(actor,'send',{...send,id:randomUUID(),operation:randomUUID(),body:'a'.repeat(4001)}),/check constraint/);
 const resource=await collaboration(actor,'resource',{room:other.id,id:randomUUID(),operation:randomUUID(),revision:0,kind:'note',title:'Private',body:'Secret'});
 await assert.rejects(collaboration(actor,'send',{...send,id:randomUUID(),operation:randomUUID(),resource_id:resource.id}),/Reference unavailable/);
 const pin=await collaboration(actor,'pin',{room:room.id,id:send.id,operation:randomUUID()});
 const again=await collaboration(actor,'pin',{room:room.id,id:send.id,operation:randomUUID()});assert.equal(pin.id,again.id);assert.equal(pin.author,actor);assert.equal(pin.source,send.id);
 for(let i=0;i<52;i++)await collaboration(actor,'send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:`Message ${i}`});
 const first=await collaboration(actor,'messages',{room:room.id});assert.equal(first.length,50);
 const last=first.at(-1),second=await collaboration(actor,'messages',{room:room.id,beforeAt:last.at,beforeId:last.id});
 assert.equal(second.length,3);assert.equal(new Set([...first,...second].map(m=>m.id)).size,53);
 for(const action of ['messages','resources','reminders','capabilities'])await assert.rejects(collaboration(users[1],action,{room:room.id}),/unavailable/);
 await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,actor]);
 await assert.rejects(collaboration(actor,'send',send),/unavailable/);
 await assert.rejects(collaboration(actor,'pin',{room:room.id,id:send.id,operation:randomUUID()}),/unavailable/);
});
test('Library rejects unsafe links and stale edits, removes pins without deleting chat',async()=>{
 const room=await create(),actor=users[0],draft={room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,kind:'link',title:'Research',body:'Notes',url:'https://example.org/research'};
 for(const url of ['javascript:alert(1)','https://user:password@example.org','https://example.org/a b'])await assert.rejects(collaboration(actor,'resource',{...draft,operation:randomUUID(),url}),/check constraint/);
 const saved=await collaboration(actor,'resource',draft);assert.equal(saved.revision,1);
 await assert.rejects(collaboration(actor,'resource',{...draft,operation:randomUUID()}),/changed/);
 const message=await collaboration(actor,'send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Research sources',resource_id:saved.id});
 const pinned=await collaboration(actor,'pin',{room:room.id,id:message.id,operation:randomUUID()});assert.equal(pinned.id,saved.id);
 assert.equal((await collaboration(actor,'resources',{room:room.id})).length,1);
 await collaboration(actor,'remove-resource',{room:room.id,id:saved.id,revision:1,operation:randomUUID()});
 assert.equal((await collaboration(actor,'messages',{room:room.id})).length,1);
 assert.equal((await collaboration(actor,'resources',{room:room.id})).length,0);
 await assert.rejects(collaboration(actor,'resource',{...draft,revision:2,operation:randomUUID()}),/unavailable/);
});
test('reminder revisions invalidate alerts, completion and membership suppress private delivery',async()=>{
 const room=await create(),actor=users[0],draft={room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,kind:'Practice session',title:'Practice',due:new Date(Date.now()-1000).toISOString(),timezone:'UTC'};
 const event=await collaboration(actor,'reminder',draft);assert.equal(event.revision,1);
 const alerts=await collaboration(actor,'alerts');assert.equal(alerts.filter(a=>a.id===draft.id).length,1);
 await collaboration(actor,'read-alert',{id:draft.id,revision:1});assert.ok((await collaboration(actor,'alerts')).find(a=>a.id===draft.id).read_at);
 await collaboration(actor,'reminder',{...draft,revision:1,due:'2099-01-01T00:00:00Z',operation:randomUUID()});
 assert.equal((await collaboration(actor,'alerts')).filter(a=>a.id===draft.id).length,0);
 await assert.rejects(collaboration(actor,'reminder',{...draft,revision:1,operation:randomUUID()}),/changed/);
 await collaboration(actor,'reminder',{...draft,revision:2,cancelled:true,operation:randomUUID()});assert.equal((await collaboration(actor,'alerts')).filter(a=>a.id===draft.id).length,0);
 await collaboration(actor,'reminder',{...draft,revision:3,operation:randomUUID()});assert.equal((await collaboration(actor,'alerts')).find(a=>a.id===draft.id).revision,4);
 await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,actor]);assert.equal((await collaboration(actor,'alerts')).filter(a=>a.id===draft.id).length,0);
});
test('report gate, durable receipt, three distinct reporters, urgent hiding, private operator boundary',async()=>{
 const room=await create(),actor=users[0],target=randomUUID();
 await collaboration(actor,'send',{room:room.id,id:target,operation:randomUUID(),body:'Reported content'});
 const report={room:room.id,id:randomUUID(),target,kind:'message',reason:'Spam',detail:'Repeated unsolicited messages'};
 assert.equal((await collaboration(actor,'capabilities',{room:room.id})).reports,false);
 await assert.rejects(collaboration(actor,'report',report),/not configured/);
 await db.exec("insert into public.mobile_operator_config values(true,'Test operator','operator@test.example',true)");
 const receipt=await collaboration(actor,'report',report),retry=await collaboration(actor,'report',{...report,id:randomUUID()});assert.equal(receipt.receipt,retry.receipt);
 assert.equal((await collaboration(actor,'messages',{room:room.id}))[0].body,'Reported content');
 const {token}=await rpc(actor,'invite',{room:room.id});
 for(const user of users.slice(1,3)){await rpc(user,'join',{token,operation:randomUUID()});await collaboration(user,'report',{...report,id:randomUUID()});}
 assert.equal((await collaboration(actor,'messages',{room:room.id}))[0].body,'Message unavailable.');
 assert.equal((await collaboration(actor,'message-states',{room:room.id,ids:[target]}))[0].body,'Message unavailable.');
 await assert.rejects(collaboration(actor,'pin',{room:room.id,id:target,operation:randomUUID()}),/unavailable/);
 await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query('select * from public.mobile_room_reports');}),/permission denied/);
 await db.query("select public.mobile_report_decision($1,'dismiss')",[receipt.receipt]);assert.equal((await collaboration(actor,'messages',{room:room.id}))[0].body,'Reported content');
 const urgent=randomUUID();await collaboration(actor,'send',{room:room.id,id:urgent,operation:randomUUID(),body:'Urgent reported content'});
 await collaboration(actor,'report',{...report,target:urgent,id:randomUUID(),reason:'Threat'});
 assert.equal((await collaboration(actor,'message-states',{room:room.id,ids:[urgent]}))[0].body,'Message unavailable.');
 await assert.rejects(collaboration(users[4],'report',report),/unavailable/);
});
test('private file commit is service-only, atomic, retry-safe and reauthorizes retrieval',async()=>{
 const room=await create(),actor=users[0],args={room:room.id,id:randomUUID(),revision:0,operation:randomUUID(),title:'Research PDF',filename:'research.pdf'},hex=Buffer.from('%PDF fixture bytes validated at edge').toString('hex');
 const commit=async(a=args)=> (await db.query("select public.mobile_file_commit($1,$2::jsonb,$3,'application/pdf') value",[actor,JSON.stringify(a),hex])).rows[0].value;
 const saved=await commit();assert.equal(saved.file_size,hex.length/2);assert.equal((await commit()).revision,1);
 await assert.rejects(commit({...args,operation:randomUUID()}),/changed/);
 await assert.rejects(collaboration(actor,'resource',{...args,id:randomUUID(),kind:'file',body:''}),/validated file/);
 await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query("select public.mobile_file_commit($1,$2::jsonb,$3,'application/pdf')",[actor,JSON.stringify(args),hex]);}),/permission denied/);
 const read=async(user)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);await tx.exec('set local role authenticated');return(await tx.query('select public.mobile_file_read($1,$2) value',[room.id,args.id])).rows[0].value;});
 assert.equal((await read(actor)).hex,hex);await assert.rejects(read(users[1]),/unavailable/);
 await commit({...args,revision:1,operation:randomUUID()});assert.equal((await collaboration(actor,'resources',{room:room.id}))[0].revision,2);
 await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,actor]);await assert.rejects(read(actor),/unavailable/);await assert.rejects(commit(),/unavailable/);
});
test('atomic one-person creation, named participation, and retry identity',async()=>{
  const args={id:randomUUID(),operation:randomUUID()};
  const first=await create(users[0],args),retry=await create(users[0],args);
  assert.equal(first.id,retry.id);assert.equal(first.members.length,1);assert.equal(first.tasks.length,0);
  await assert.rejects(create(users[0],{...args,name:'Changed retry'}),/Retry changed/);
  await assert.rejects(create(users[11]),/Add your name/);
  await assert.rejects(create(users[0],{name:' '}),/check constraint/);
});
test('outsiders cannot read any protected surface or direct table; invite preview is minimal',async()=>{
  const room=await create(),{token}=await rpc(users[0],'invite',{room:room.id});
  const preview=await rpc(users[1],'preview',{token});
  assert.deepEqual(Object.keys(preview).sort(),['count','joined','name','subject']);
  for(const action of ['read','invite','activity'])await assert.rejects(rpc(users[1],action,{room:room.id}),/unavailable/);
  await assert.rejects(rpc(null,'list'),/Sign in/);
  await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query('select * from public.mobile_rooms');}),/permission denied/);
  await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query('select public.mobile_room_snapshot($1)',[room.id]);}),/permission denied/);
  await assert.rejects(rpc(users[1],'preview',{token:'invalid'}),/invalid or revoked/);
});
test('capacity 10, idempotent existing joins, invalid and revoked invitations',async()=>{
  const room=await create(),{token}=await rpc(users[0],'invite',{room:room.id});
  for(const user of users.slice(1,10))await rpc(user,'join',{token,operation:randomUUID()});
  await assert.rejects(rpc(users[10],'join',{token,operation:randomUUID()}),/full/);
  assert.equal((await rpc(users[1],'join',{token,operation:randomUUID()})).members.length,10);
  await db.query('update public.mobile_rooms set invite_active=false where id=$1',[room.id]);
  await assert.rejects(rpc(users[10],'join',{token,operation:randomUUID()}),/invalid or revoked/);
});
test('nonowner completion credits owner; owner changes preserve credit; reopen and recomplete update actor',async()=>{
  const room=await create(),{token}=await rpc(users[0],'invite',{room:room.id});
  await rpc(users[1],'join',{token,operation:randomUUID()});
  const draft=addTask(room);
  await rpc(users[1],'task',draft);
  const complete={...draft,revision:1,status:'Done',operation:randomUUID()};
  const done=(await rpc(users[0],'task',complete)).tasks[0];
  assert.equal(done.completedBy,users[0]);assert.equal(done.creditedOwner,users[1]);
  const repeat=(await rpc(users[0],'task',complete)).tasks[0];assert.equal(repeat.revision,done.revision);
  const changed=(await rpc(users[1],'task',{...complete,revision:2,owner:users[0],operation:randomUUID()})).tasks[0];
  assert.equal(changed.creditedOwner,users[1]);assert.equal(changed.completedAt,done.completedAt);
  const reopened=(await rpc(users[1],'task',{...complete,revision:3,status:'Doing',operation:randomUUID()})).tasks[0];
  assert.equal(reopened.completedAt,null);assert.equal(reopened.completedBy,null);assert.equal(reopened.creditedOwner,null);
  const again=(await rpc(users[1],'task',{...complete,revision:4,owner:users[0],operation:randomUUID()})).tasks[0];
  assert.equal(again.completedBy,users[1]);assert.equal(again.creditedOwner,users[0]);
  const activity=await rpc(users[0],'activity',{room:room.id});
  assert.equal(activity.filter(e=>e.action==='Completed task').length,2);
  assert.equal(activity.filter(e=>e.action==='Reopened task').length,1);
});
test('stale revisions, wrong-room task ids, deleted targets and removed membership reject writes',async()=>{
  const room=await create(),other=await create(),draft=addTask(room,{owner:null});
  await rpc(users[0],'task',draft);
  await assert.rejects(rpc(users[0],'task',{...draft,operation:randomUUID()}),/Task changed/);
  await assert.rejects(rpc(users[0],'task',{...draft,room:other.id,revision:1,operation:randomUUID()}),/unavailable/);
  await db.query('update public.mobile_room_tasks set deleted_at=now() where id=$1',[draft.id]);
  assert.equal((await rpc(users[0],'read',{room:room.id})).tasks.length,0);
  await assert.rejects(rpc(users[0],'task',{...draft,revision:1,operation:randomUUID()}),/unavailable/);
  await assert.rejects(rpc(users[0],'task',{...draft,id:randomUUID(),revision:1,operation:randomUUID()}),/cannot recreate/);
  await db.query('delete from public.mobile_room_members where room_id=$1',[room.id]);
  await assert.rejects(rpc(users[0],'read',{room:room.id}),/unavailable/);
  await assert.rejects(rpc(users[0],'task',draft),/unavailable/);
});
test('server validates owner, due acknowledgement and timezone independently of UI',async()=>{
  const room=await create();
  await assert.rejects(rpc(users[0],'task',addTask(room)),/current member/);
  await assert.rejects(rpc(users[0],'task',addTask(room,{owner:null,due:'2000-01-01T00:00:00Z'})),/Confirm/);
  await assert.rejects(rpc(users[0],'task',addTask(room,{owner:null,due:'2100-01-01T00:00:00Z'})),/Confirm/);
  await assert.rejects(rpc(users[0],'task',addTask(room,{owner:null,timezone:'Invalid/Zone'})),/timezone/);
  const accepted=await rpc(users[0],'task',addTask(room,{owner:null,due:'2000-01-01T00:00:00Z',acknowledgeDue:true}));
  assert.equal(accepted.tasks.length,1);
});
