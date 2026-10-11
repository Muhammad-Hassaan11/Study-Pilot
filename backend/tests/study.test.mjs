import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
let db;const owner=randomUUID(),other=randomUUID();
const invoke=(change,user=owner)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);await tx.exec('set local role authenticated');return (await tx.query('select public.mutate_mobile_study($1::jsonb) value',[JSON.stringify(change)])).rows[0].value;});
const start=(at,extra={})=>{const id=randomUUID();return {id:randomUUID(),owner,sessionId:id,revision:0,kind:'start',at,session:{id,owner,setId:randomUUID(),ordinal:1,courseId:null,courseName:'General study',timezone:'UTC',...extra}};};
const change=(s,kind,revision,at)=>({id:randomUUID(),owner,sessionId:s.sessionId,kind,revision,at});
before(async()=>{db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.seed_test_google() returns trigger language plpgsql as $$ begin insert into auth.identities values(new.id,'google');return new;end;$$;create trigger test_google after insert on auth.users for each row execute function auth.seed_test_google();create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);const dir=new URL('../supabase/migrations/',import.meta.url);for(const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())await db.exec(await readFile(new URL(name,dir),'utf8'));for(const id of [owner,other])await db.query('insert into auth.users values($1)',[id]);});
after(async()=>await db?.close());
test('canonical completion is atomic and idempotent; rejects replay mutation, premature credit and foreign ownership',async()=>{
  const at=Date.now()-4000000,s=start(at);let data=await invoke(s);assert.equal(data.sessions[0].active,0);assert.equal(data.sessions[0].duration,1500);
  await assert.rejects(invoke(change(s,'complete',0,at+10000)),/Invalid focus transition/);
  await assert.rejects(invoke(s,other),/account changed/);
  data=await invoke(change(s,'pause',0,at+378000));assert.equal(data.sessions[0].active,378);
  data=await invoke(change(s,'resume',1,at+438000));assert.equal(data.sessions[0].expiry,at+1560000);
  const complete=change(s,'complete',2,at+1560000);data=await invoke(complete);assert.equal(data.credits.length,1);assert.equal(data.credits[0].seconds,1500);assert.deepEqual(await invoke(complete),data);
  await assert.rejects(invoke({...complete,at:complete.at+1}),/Changed operation retry/);await assert.rejects(invoke(change(s,'complete',2,at+1560000)),/Session changed/);
});
test('competing offline device records are preserved as ended and cannot create overlapping credit',async()=>{
  const at=Date.now()-2000000,a=start(at),b=start(at+1000);await invoke(a);let data=await invoke(b);assert.equal(data.sessions.find(s=>s.id===b.sessionId).status,'ended');data=await invoke(change(b,'complete',0,at+1501000));assert.equal(data.credits.length,1);data=await invoke(change(a,'complete',0,at+1500000));assert.equal(data.credits.length,2);
  const late=start(at+5000);data=await invoke(late);assert.equal(data.sessions.find(s=>s.id===late.sessionId).status,'ended');assert.equal(data.sessions.filter(s=>['running','paused'].includes(s.status)).length,0);
});
test('preferences validate and RLS denies direct mutation and cross-account reads',async()=>{
  const op={id:randomUUID(),owner,sessionId:'preferences',revision:0,kind:'preferences',at:Date.now(),goal:25,reminder:false};await assert.rejects(invoke({...op,goal:26}),/25/);const data=await invoke(op);assert.equal(data.goal,25);assert.deepEqual(await invoke(op),data);
  await db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[other]);await tx.exec('set local role authenticated');assert.equal((await tx.query('select * from public.mobile_study')).rows.length,0);});
  await assert.rejects(db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[owner]);await tx.exec('set local role authenticated');await tx.exec("update public.mobile_study set document='{}'");}),/permission denied/);
});
