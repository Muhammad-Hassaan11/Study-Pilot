import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
let db;const owner=randomUUID(),other=randomUUID(),legacy=randomUUID(),period=randomUUID(),course=randomUUID(),sameName=randomUUID(),series=randomUUID();
const rpc=(name,args,user=owner)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);await tx.exec('set local role authenticated');const params=args.map((_,i)=>`$${i+1}`).join(',');return (await tx.query(`select public.${name}(${params}) value`,args)).rows[0].value;});
const mutation=(kind,id,revision,extra)=>JSON.stringify({kind,id,revision,operation:randomUUID(),...extra});
const preview=(kind,target,args={},user=owner)=>rpc('mobile_controls_preview',[kind,target,JSON.stringify(args)],user);
const commit=(p,user=owner,operation=randomUUID())=>rpc('mobile_controls_commit',[p.token,operation,'DELETE'],user);
before(async()=>{db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);const dir=new URL('../supabase/migrations/',import.meta.url);for(const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())await db.exec(await readFile(new URL(name,dir),'utf8'));for(const id of [owner,other,legacy]){await db.query('insert into auth.users values($1)',[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student','UTC')",[id]);}for(const id of [owner,other])await db.query("insert into auth.identities values($1,'google')",[id]);});
after(async()=>await db?.close());
test('Google authorization rejects old anonymous endpoints and direct reads but permits restricted inventory',async()=>{
 await assert.rejects(rpc('mobile_rooms_api',['list','{}'],legacy),/Google/);
 await assert.rejects(rpc('mutate_mobile_academics',[mutation('period',period,0,{draft:{name:'Fall',start:'',end:''}})],legacy),/Google/);
 const inventory=await rpc('mobile_legacy_inventory',[],legacy);assert.equal(inventory.claim.length,64);
 await db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[legacy]);await tx.exec('set local role authenticated');assert.equal((await tx.query('select * from public.student_profiles')).rows.length,0);});
});
test('course delete is scoped, preview-checked, atomic, idempotent and cannot resurrect a tombstoned ID',async()=>{
 await rpc('mutate_mobile_academics',[mutation('period',period,0,{draft:{name:'Fall',start:'',end:''}})]);
 const draft={name:'Same name',periodId:period,code:'A',credits:'3',color:''};await rpc('mutate_mobile_academics',[mutation('course',course,1,{draft})]);await rpc('mutate_mobile_academics',[mutation('course',sameName,2,{draft:{...draft,code:'B'}})]);
 await rpc('mutate_mobile_planner',[mutation('class',series,0,{from:'2026-01-01',draft:{courseId:course,periodId:period,days:[0,1,2,3,4,5,6],start:'09:00',end:'10:00',timezone:'UTC',room:'A',fold:'',cancelled:false}})]);
 const p=await preview('course-delete',course);assert.equal(p.impact.series,1);assert.equal(p.impact.name,'Same name');await assert.rejects(commit(p,other),/Preview/);
 const operation=randomUUID(),result=await commit(p,owner,operation);assert.deepEqual(await commit(p,owner,operation),result);
 const doc=(await db.query('select document from public.mobile_academics where owner=$1',[owner])).rows[0].document;assert.equal(doc.courses.length,1);assert.equal(doc.courses[0].id,sameName);
 await assert.rejects(rpc('mutate_mobile_academics',[mutation('course',course,doc.revision,{draft})]),/Deleted/);
});
test('removal preserves single attendance by default and future-series barrier survives old-client saves',async()=>{
 const id=randomUUID();await rpc('mutate_mobile_planner',[mutation('class',id,2,{from:'2020-01-01',draft:{courseId:sameName,periodId:period,days:[0,1,2,3,4,5,6],start:'09:00',end:'10:00',timezone:'UTC',room:'A',fold:'',cancelled:false}})]);
 await rpc('mutate_mobile_planner',[mutation('attendance',id,3,{date:'2020-01-02',status:'Attended'})]);
 const p=await preview('timetable',id,{scope:'single',date:'2020-01-02',preserve:true});await commit(p);
 let doc=(await db.query('select document from public.mobile_planner where owner=$1',[owner])).rows[0].document;assert.equal(doc.attendance[`${id}:2020-01-02`].status,'Attended');assert.equal(doc.series[0].exceptions[0].preserveAttendance,true);
 await commit(await preview('timetable',id,{scope:'single',date:'2020-01-02',preserve:false}));doc=(await db.query('select document from public.mobile_planner where owner=$1',[owner])).rows[0].document;assert.equal(doc.attendance[`${id}:2020-01-02`],undefined);assert.equal(doc.attendanceAudit.length,1);
 await commit(await preview('timetable',sameName,{scope:'subject'}));doc=(await db.query('select document from public.mobile_planner where owner=$1',[owner])).rows[0].document;assert.ok(doc.series[0].removedFrom>0);
});
test('owner transfer requires acceptance; deletion revokes all members and queued cleanup is retryable',async()=>{
 const rid=randomUUID(),room=await rpc('mobile_rooms_api',['create',JSON.stringify({id:rid,operation:randomUUID(),name:'Room',subject:'Project',due:'2030-01-01T12:00:00Z',timezone:'UTC',acknowledgeDue:true})]);assert.equal(room.ownerUserId,owner);
 await db.query('insert into public.mobile_room_members values($1,$2)',[rid,other]);await assert.rejects(preview('room-delete',rid,{},other),/owner/);
 await commit(await preview('room-transfer',rid,{recipient:other}));let state=(await db.query('select owner_user_id from public.mobile_rooms where id=$1',[rid])).rows[0];assert.equal(state.owner_user_id,owner);
 await commit(await preview('room-accept',rid,{},other),other);state=(await db.query('select owner_user_id from public.mobile_rooms where id=$1',[rid])).rows[0];assert.equal(state.owner_user_id,other);
 await assert.rejects(preview('room-delete',rid),/owner/);await commit(await preview('room-delete',rid,{},other),other);assert.equal((await db.query('select * from public.mobile_room_members where room_id=$1',[rid])).rows.length,0);
 await assert.rejects(rpc('mobile_rooms_api',['read',JSON.stringify({room:rid})]),/unavailable|deleted|membership/i);
 assert.equal((await db.query('select public.mobile_run_room_cleanup(20) n')).rows[0].n,1);assert.equal((await db.query('select public.mobile_run_room_cleanup(20) n')).rows[0].n,0);
});
test('legacy collision import requires both identities, gives new IDs and returns a durable receipt',async()=>{
 await db.query('insert into public.mobile_academics values($1,$2,now())',[legacy,JSON.stringify({owner:legacy,revision:0,courses:[{id:randomUUID(),periodId:'old-period',name:'Same name',code:'',credits:'',color:'',archived:false}],periods:[{id:'old-period',name:'Legacy',start:'',end:''}],receipts:{}})]);
 const {claim}=await rpc('mobile_legacy_inventory',[],legacy);const p=await rpc('mobile_import_legacy',[claim,true]);assert.equal(p.courses,1);const result=await rpc('mobile_import_legacy',[claim,false]);assert.equal(result.complete,true);assert.deepEqual(await rpc('mobile_import_legacy',[claim,false]),result);await assert.rejects(rpc('mobile_import_legacy',[claim,false],other),/proof/);
 const source=(await db.query('select document from public.mobile_academics where owner=$1',[legacy])).rows[0].document;assert.equal(source.courses.length,1);const dest=(await db.query('select document from public.mobile_academics where owner=$1',[owner])).rows[0].document;assert.notEqual(dest.courses.at(-1).id,source.courses[0].id);assert.equal(dest.courses.at(-1).periodId,dest.periods.at(-1).id);
});
