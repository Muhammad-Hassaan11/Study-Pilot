import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
let db;const owner=randomUUID(),other=randomUUID(),guest=randomUUID();
const service=(action,args,actor=owner)=>db.query('select public.mobile_ai_service($1,$2,$3) result',[actor,action,JSON.stringify(args)]).then(r=>r.rows[0].result);
const client=(action,args={},actor=owner)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return (await tx.query('select public.mobile_ai_client($1,$2) result',[action,JSON.stringify(args)])).rows[0].result;});
before(async()=>{db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);const dir=new URL('../supabase/migrations/',import.meta.url);for(const f of (await readdir(dir)).filter(f=>f.endsWith('.sql')).sort())try{await db.exec(await readFile(new URL(f,dir),'utf8'));}catch(e){throw new Error(f+': '+e.message);}for(const id of [owner,other,guest]){await db.query('insert into auth.users values($1)',[id]);if(id!==guest)await db.query("insert into auth.identities values($1,'google')",[id]);}});
after(async()=>await db?.close());
const draft={title:'Revise chapter 3',type:'Task',courseId:'',subtype:'',date:'',time:'',timezone:'UTC',fold:'',notes:'',reminders:[],dueKind:'none',reminderRules:[]};
test('unauthenticated identity and direct table/service access are denied',async()=>{
 await assert.rejects(client('read',{},guest),/Google/);
 await assert.rejects(service('begin',{id:randomUUID()},guest),/Google/);
 await db.transaction(async tx=>{await tx.exec('set local role authenticated');await assert.rejects(tx.query('select * from public.mobile_ai_operations'),/permission/);});
});
test('batch commit is atomic, idempotent and owner-scoped; undo preserves receipt',async()=>{
 const id=randomUUID(),target=randomUUID(),begin=await service('begin',{id,revision:0,text:'Add a task',fingerprint:'one'});assert.equal(begin.status,'started');
 const change={domain:'planner',change:{kind:'deadline',id:target,revision:0,operation:randomUUID(),draft}};
 const args={id,academicRevision:0,plannerRevision:0,result:{kind:'saved',text:'Added to your planner',items:[{id:target,kind:'item',title:draft.title}]},changes:[change],pending:null};
 const result=await service('finish',args);assert.equal(result.kind,'saved');assert.equal((await client('status',{id},other)).status,'missing');
 assert.equal((await service('begin',{id,revision:0,text:'Add a task',fingerprint:'one'})).status,'committed');await assert.rejects(service('begin',{id,revision:0,text:'different',fingerprint:'two'}),/Changed retry/);
 assert.equal((await db.query('select document from public.mobile_planner where owner=$1',[owner])).rows[0].document.deadlines.length,1);
 const undone=await client('undo',{id});assert.equal(undone.undone,true);assert.equal((await client('undo',{id})).undone,true);assert.equal((await db.query('select document from public.mobile_planner where owner=$1',[owner])).rows[0].document.deadlines.length,0);
});
test('invalid second mutation rolls back first and canonical revisions',async()=>{
 const c=await client('read'),id=randomUUID();const begin=await service('begin',{id,revision:c.revision,text:'Add two items',fingerprint:'batch'});
 const revision=begin.planner.revision;
 await assert.rejects(service('finish',{id,academicRevision:begin.academics.revision,plannerRevision:revision,result:{kind:'saved'},changes:[{domain:'planner',change:{kind:'deadline',id:randomUUID(),revision,operation:randomUUID(),draft}},{domain:'planner',change:{kind:'deadline',id:randomUUID(),revision:revision+1,operation:randomUUID(),draft:{...draft,type:'Exam',dueKind:'date',date:'invalid'}}}]}));
 const doc=(await db.query('select document from public.mobile_planner where owner=$1',[owner])).rows[0].document;assert.equal(doc.revision,revision);assert.equal(doc.deadlines.length,0);
 await service('finish',{id,result:{kind:'question',text:'What date?'},pending:{type:'question'}});
});
test('voice is private; clearing removes audio but not domain records',async()=>{
 const id=randomUUID();await service('voice-quota',{id,fingerprint:'audio'});await service('media-save',{id,hex:'0000000066747970',media:'audio/mp4',duration:1,transcript:'My voice'});
 assert.equal((await service('media-read',{id})).transcript,'My voice');assert.equal(await service('media-read',{id},other),null);
 await client('clear');assert.equal(await service('media-read',{id}),null);
});

test('voice retries are charged once and cleared uploads cannot resurrect audio',async()=>{
 const id=randomUUID();await service('voice-quota',{id,fingerprint:'same'});
 await assert.rejects(service('voice-quota',{id,fingerprint:'same'}),/processing/);
 await assert.rejects(service('voice-quota',{id,fingerprint:'changed'}),/Changed/);
 assert.equal((await service('voice-status',{id})).status,'processing');
 await client('clear');await assert.rejects(service('media-save',{id,hex:'0000000066747970',media:'audio/mp4',duration:1,transcript:'Late voice'}),/cleared/);
 assert.equal((await service('voice-status',{id})).status,'expired');
});
