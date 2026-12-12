// Role, context, interests and the first-run mark (migration 202612120002), through the RPCs that phones call.
import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
const NAME='202612120002_profile_role.sql';
let db;const existing=randomUUID(),owner=randomUUID(),other=randomUUID();
const account=async id=>{await db.query('insert into auth.users(id) values($1) on conflict do nothing',[id]);await db.query("insert into auth.identities(user_id,provider) values($1,'google')",[id]);};
before(async()=>{
 const boot=(await readFile(new URL('./ai-planner.test.mjs',import.meta.url),'utf8')).match(/await db\.exec\(`([\s\S]*?)`\)/)[1];
 db=new PGlite();await db.exec(boot);
 const dir=new URL('../supabase/migrations/',import.meta.url);
 for(const f of (await readdir(dir)).filter(f=>f.endsWith('.sql')).sort()){
  if(f===NAME){await account(existing);await db.query("insert into public.student_profiles(id,display_name) values($1,'Student A')",[existing]);}
  await db.exec(await readFile(new URL(f,dir),'utf8'));
 }
 for(const id of [owner,other]){await account(id);await db.query('insert into public.student_profiles(id) values($1)',[id]);}
});
after(async()=>await db?.close());
const as=(id,sql,args=[])=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await tx.exec('set local role authenticated');return (await tx.query(sql,args)).rows;});
const row=async(id=owner)=>(await db.query('select revision::int,display_name,degree,role,role_context,interests,onboarded_at from public.student_profiles where id=$1',[id])).rows[0];
const save=(id,revision,name,details)=>details===undefined
 ?as(id,'select public.save_student_profile($1,$2,$3,$4,$5)',[revision,name,'','UTC','system'])
 :as(id,'select public.save_student_profile($1,$2,$3,$4,$5,$6)',[revision,name,'','UTC','system',JSON.stringify(details)]);
const code=expected=>e=>{assert.equal(e.code,expected,e.message);return true;};
const steps={role:'teacher',role_context:'university',interests:['meetings','ai'],onboarded:true};

test('accounts from before are onboarded without a role; a new account is not onboarded',async()=>{
 const old=await row(existing),fresh=await row();
 assert.ok(old.onboarded_at);assert.equal(old.role,null);assert.deepEqual(old.interests,[]);
 assert.equal(fresh.onboarded_at,null);assert.equal(fresh.role,null);
});
test('the steps save once, and older apps never clear them',async()=>{
 await save(owner,(await row()).revision,'Student A',steps);
 const first=await row();
 assert.deepEqual([first.role,first.role_context,first.interests],['teacher','university',['meetings','ai']]);assert.ok(first.onboarded_at);
 await save(owner,first.revision,'Renamed');
 await save(owner,first.revision+1,'Renamed',{degree:'BS CS',semester:3,bio:null});
 await save(owner,first.revision+2,'Renamed',{onboarded:true});
 const last=await row();
 assert.deepEqual([last.role,last.role_context,last.interests,last.degree],['teacher','university',['meetings','ai'],'BS CS']);
 assert.deepEqual(last.onboarded_at,first.onboarded_at);
});
test('a role can change, its context and interests can be emptied, and each key works alone',async()=>{
 await save(owner,(await row()).revision,'Renamed',{role:'professional'});
 let r=await row();assert.deepEqual([r.role,r.role_context,r.interests.length],['professional','university',2]);
 await save(owner,r.revision,'Renamed',{role_context:null,interests:[]});
 r=await row();assert.deepEqual([r.role,r.role_context,r.interests],['professional',null,[]]);
});
test('invalid values and stale revisions change nothing',async()=>{
 const r=await row();
 for(const bad of [{role:null},{role:''},{role:'admin'},{role:1},{role_context:5},{role_context:'x'.repeat(41)},{interests:'ai'},{interests:null},{interests:['']},{interests:[1]},{interests:['x'.repeat(41)]},{interests:Array(31).fill('ai')},{onboarded:false},{onboarded:null},{onboarded:'true'}])
  await assert.rejects(save(owner,r.revision,'Bad',bad),code('22023'),JSON.stringify(bad));
 await assert.rejects(save(owner,r.revision-1,'Old',steps),code('40001'));
 assert.deepEqual(await row(),r);
});
test('the offline queue carries the new keys, and a repeat of the same operation changes nothing',async()=>{
 const r=await row(),operation=randomUUID();
 const change={expected_revision:r.revision,profile_name:'Renamed',profile_university:'',profile_timezone:'UTC',profile_appearance:'system',profile_details:steps};
 const sync=()=>as(owner,"select public.mobile_offline_sync(1,'profile',$1,$2,$3) v",[operation,JSON.stringify(change),owner]);
 const [a]=await sync(),[b]=await sync();
 assert.deepEqual(a.v,b.v);assert.equal(a.v.document.role,'teacher');assert.ok(a.v.document.onboarded_at);
 assert.equal((await row()).revision,r.revision+1);
});
test('an account reads and changes only its own row',async()=>{
 const mine=await row();
 assert.deepEqual((await as(other,'select id from public.student_profiles')).map(r=>r.id),[other]);
 await as(other,"update public.student_profiles set role='student' where id=$1",[owner]);
 assert.deepEqual(await row(),mine);
 await assert.rejects(as(other,"update public.student_profiles set role='admin' where id=$1",[other]),code('23514'));
 await assert.rejects(as(other,'update public.student_profiles set interests=$2 where id=$1',[other,['x'.repeat(9000)]]),code('23514'));
});
test('no policy, and no function except the one that saves it, reads the role',async()=>{
 const policies=(await db.query("select policyname from pg_policies where coalesce(qual,'')||coalesce(with_check,'') ~ '(role_context|onboarded_at|\\mrole\\M *=)'")).rows;
 assert.deepEqual(policies,[]);
 const readers=(await db.query("select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosrc ~ '(role_context|onboarded_at|profile_details->>.role)'")).rows.map(r=>r.proname);
 assert.deepEqual(readers,['restricted_save_student_profile']);
});
test('changing the role does not change what an account can read',async()=>{
 const seen=async()=>{
  const out={};
  for(const t of ['mobile_academics','mobile_planner','mobile_grading','mobile_study'])out[t]=(await as(owner,`select count(*)::int n from public.${t}`))[0].n;
  out.rooms=(await as(owner,"select public.mobile_rooms_api('list','{}') v"))[0].v;
  out.clubs=(await as(owner,"select public.mobile_clubs_api('list','{}') v"))[0].v;
  return out;
 };
 const before=await seen();
 for(const role of ['student','teacher','professional']){await save(owner,(await row()).revision,'Renamed',{role});assert.deepEqual(await seen(),before,role);}
});
