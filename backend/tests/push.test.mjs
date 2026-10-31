import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Records what pg_net would send instead of calling Expo.
const netStub=`create schema net;create table net.sent(url text,body jsonb);
 create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds int default 2000) returns bigint
 language sql as $$insert into net.sent values(url,body) returning 1::bigint$$;`;

test('room messages push generic alerts to other members only',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;${netStub}`);
  const root=new URL('../supabase/migrations/',import.meta.url);for(const f of (await readdir(root)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(f,root),'utf8'));
  const [owner,member,outsider,anonymous]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
  for(const id of [owner,member,outsider,anonymous]){await db.query('insert into auth.users values($1)',[id]);if(id!==anonymous)await db.query("insert into auth.identities values($1,'google')",[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student','UTC')",[id]);}
  const as=(actor,sql,args=[])=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return (await tx.query(sql,args)).rows;});
  const rpc=(actor,fn,action,args={})=>as(actor,`select public.${fn}($1,$2) value`,[action,JSON.stringify(args)]).then(r=>r[0].value);
  const push=(actor,action,token)=>as(actor,'select public.mobile_push_api($1,$2,$3)',[action,token,'android']);
  const room=await rpc(owner,'mobile_rooms_api','create',{id:randomUUID(),operation:randomUUID(),name:'Secret room',subject:'CS101',due:'2099-11-20T12:00:00Z',timezone:'UTC'});
  const {token}=await rpc(owner,'mobile_rooms_api','invite',{room:room.id});await rpc(member,'mobile_rooms_api','join',{token,operation:randomUUID()});
  const tokens={owner:'ExponentPushToken[owner]',member:'ExponentPushToken[member]',outsider:'ExponentPushToken[outsider]'};
  await push(owner,'register',tokens.owner);await push(member,'register',tokens.member);await push(outsider,'register',tokens.outsider);
  await assert.rejects(push(anonymous,'register','ExponentPushToken[anon]'));
  await assert.rejects(push(member,'register','not-a-token'));

  const send=(actor,body)=>rpc(actor,'mobile_collaboration_api','send',{room:room.id,id:randomUUID(),operation:randomUUID(),body});
  await send(owner,'Very private text');
  const sent=(await db.query('select url,body from net.sent')).rows;
  assert.equal(sent.length,1);assert.equal(sent[0].url,'https://exp.host/--/api/v2/push/send');
  assert.deepEqual(sent[0].body.map(m=>m.to),[tokens.member]);
  const text=JSON.stringify(sent[0].body);assert.ok(!text.includes('Very private text'));assert.ok(!text.includes('Secret room'));
  assert.equal(sent[0].body[0].data.room,room.id);

  // A device changes hands: the token follows whoever registers it now.
  await push(outsider,'register',tokens.member);await db.exec('delete from net.sent');await send(owner,'Second');
  assert.equal((await db.query('select 1 from net.sent')).rows.length,0);
  await push(member,'register',tokens.member);
  await push(outsider,'unregister',tokens.member);
  assert.equal((await db.query('select owner from public.mobile_push_tokens where token=$1',[tokens.member])).rows[0].owner,member);
  await push(member,'unregister',tokens.member);
  assert.equal((await db.query('select 1 from public.mobile_push_tokens where token=$1',[tokens.member])).rows.length,0);

  await push(member,'register',tokens.member);await db.exec('delete from net.sent');
  const hidden=await send(owner,'Hidden');await db.query('update public.mobile_room_messages set hidden=true where id=$1',[hidden.id]);
  await db.query('update public.mobile_rooms set deleted_at=now() where id=$1',[room.id]);
  await db.query("insert into public.mobile_room_messages(id,room_id,author,body) values($1,$2,$3,'after delete')",[randomUUID(),room.id,owner]);
  assert.equal((await db.query('select 1 from net.sent')).rows.length,1);
 }finally{await db.close();}
});
