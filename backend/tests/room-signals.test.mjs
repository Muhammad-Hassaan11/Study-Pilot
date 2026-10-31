import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Minimal stand-in for Supabase's realtime schema so the policy and triggers are exercised.
const realtimeStub=`create schema realtime;
 create table realtime.messages(topic text not null,extension text not null,event text,payload jsonb,private boolean);
 alter table realtime.messages enable row level security;
 grant usage on schema realtime to authenticated;grant select on realtime.messages to authenticated;
 create function realtime.topic() returns text language sql stable as $$select nullif(current_setting('realtime.topic',true),'')$$;
 grant execute on function realtime.topic() to authenticated;
 create function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language sql as
  $$insert into realtime.messages(topic,extension,event,payload,private) values(topic,'broadcast',event,payload,private)$$;`;

test('room signals reach only verified members of live rooms and never block writes',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;${realtimeStub}`);
  const root=new URL('../supabase/migrations/',import.meta.url);for(const f of (await readdir(root)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(f,root),'utf8'));
  const [owner,member,outsider,anonymous]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
  for(const id of [owner,member,outsider,anonymous]){await db.query('insert into auth.users values($1)',[id]);if(id!==anonymous)await db.query("insert into auth.identities values($1,'google')",[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student','UTC')",[id]);}
  const as=(actor,work)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return work(tx);});
  const rpc=(actor,fn,action,args={})=>as(actor,async tx=>(await tx.query(`select public.${fn}($1,$2) value`,[action,JSON.stringify(args)])).rows[0].value);
  const room=await rpc(owner,'mobile_rooms_api','create',{id:randomUUID(),operation:randomUUID(),name:'Signals',subject:'CS101',due:'2099-11-20T12:00:00Z',timezone:'UTC'});
  const {token}=await rpc(owner,'mobile_rooms_api','invite',{room:room.id});await rpc(member,'mobile_rooms_api','join',{token,operation:randomUUID()});
  const topic='mobile-room:'+room.id;
  const allowed=(actor,t=topic)=>as(actor,async tx=>(await tx.query('select public.mobile_room_signal_allowed($1) ok',[t])).rows[0].ok);
  const visible=actor=>as(actor,async tx=>{await tx.query("select set_config('realtime.topic',$1,true)",[topic]);return(await tx.query('select payload from realtime.messages where topic=$1',[topic])).rows;});

  await db.exec('delete from realtime.messages');
  const message=await rpc(owner,'mobile_collaboration_api','send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Private text'});
  const sent=(await db.query('select topic,event,payload,private from realtime.messages')).rows;
  assert.ok(sent.length>=1);
  for(const row of sent){assert.equal(row.topic,topic);assert.equal(row.event,'changed');assert.equal(row.private,true);assert.ok(!JSON.stringify(row.payload).includes('Private text'));}
  assert.ok(sent.some(row=>row.payload.kind==='mobile_room_messages'));

  await rpc(member,'mobile_room_details','react',{room:room.id,id:message.id,emoji:'👍',active:true,operation:randomUUID()});
  assert.ok((await db.query("select 1 from realtime.messages where payload->>'kind'='mobile_message_reactions' and topic=$1",[topic])).rows.length);

  assert.equal(await allowed(owner),true);assert.equal(await allowed(member),true);
  assert.equal(await allowed(outsider),false);assert.equal(await allowed(anonymous),false);
  assert.equal(await allowed(owner,'mobile-room:not-a-uuid'),false);assert.equal(await allowed(owner,'room:'+room.id),false);
  assert.ok((await visible(member)).length>0);assert.equal((await visible(outsider)).length,0);

  await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,member]);
  assert.equal(await allowed(member),false);assert.equal((await visible(member)).length,0);
  await db.query('update public.mobile_rooms set deleted_at=now() where id=$1',[room.id]);
  assert.equal(await allowed(owner),false);

  await db.query('update public.mobile_rooms set deleted_at=null where id=$1',[room.id]);
  await db.exec("create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language plpgsql as $$begin raise exception 'realtime down';end$$;");
  const after=await rpc(owner,'mobile_collaboration_api','send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Still saved'});
  assert.equal((await db.query('select body from public.mobile_room_messages where id=$1',[after.id])).rows[0].body,'Still saved');
 }finally{await db.close();}
});
