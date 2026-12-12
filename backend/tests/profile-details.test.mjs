// Degree, semester and bio on the profile (migration 202612110001), through the RPC that phones call.
import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
let db;const owner=randomUUID(),other=randomUUID(),guest=randomUUID();
before(async()=>{
 const boot=(await readFile(new URL('./ai-planner.test.mjs',import.meta.url),'utf8')).match(/await db\.exec\(`([\s\S]*?)`\)/)[1];
 db=new PGlite();await db.exec(boot);
 const dir=new URL('../supabase/migrations/',import.meta.url);
 for(const f of (await readdir(dir)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(f,dir),'utf8'));
 for(const id of [owner,other]){await db.query('insert into auth.users(id) values($1) on conflict do nothing',[id]);await db.query("insert into auth.identities(user_id,provider) values($1,'google')",[id]);}
});
after(async()=>await db?.close());
const as=(id,sql,args=[])=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await tx.exec('set local role authenticated');return (await tx.query(sql,args)).rows;});
let names;
const save=async(id,revision,name,details)=>{
 names??=(await db.query("select proargnames n from pg_proc where proname='save_student_profile'")).rows[0].n;
 const args=names.slice(0,5).map(n=>/revision/.test(n)?revision:/univ/.test(n)?'Test University':/zone/.test(n)?'Asia/Karachi':/appear|theme/.test(n)?'system':name);
 return details===undefined?as(id,'select public.save_student_profile($1,$2,$3,$4,$5)',args):as(id,'select public.save_student_profile($1,$2,$3,$4,$5,$6)',[...args,JSON.stringify(details)]);
};
const row=async()=>(await db.query('select revision::int,degree,semester,bio from public.student_profiles where id=$1',[owner])).rows[0];

test('older apps save without the new fields, and never wipe them',async()=>{
 await db.query('insert into public.student_profiles(id) values($1) on conflict do nothing',[owner]);let r=await row();
 await save(owner,r.revision,'Test');r=await row();assert.deepEqual([r.degree,r.semester,r.bio],[null,null,null]);
 await save(owner,r.revision,'Test',{degree:'BS CS',semester:3,bio:'Hi'});r=await row();assert.deepEqual([r.degree,r.semester,r.bio],['BS CS',3,'Hi']);
 await save(owner,r.revision,'Renamed');r=await row();assert.deepEqual([r.degree,r.semester,r.bio],['BS CS',3,'Hi']);
});
test('a sent null clears only that field',async()=>{
 let r=await row();await save(owner,r.revision,'Test',{bio:null});r=await row();assert.deepEqual([r.degree,r.semester,r.bio],['BS CS',3,null]);
 await save(owner,r.revision,'Test',{semester:3.0});assert.equal((await row()).semester,3);
});
test('bad values, stale edits and other accounts are refused',async()=>{
 const r=await row();
 await assert.rejects(save(owner,r.revision-1,'Old',{degree:'X'}));
 await assert.rejects(save(owner,r.revision,'Test',{semester:13}));
 await assert.rejects(save(owner,r.revision,'Test',{degree:'x'.repeat(81)}));
 await assert.rejects(save(guest,0,'Nobody'));
 assert.deepEqual(await row(),r);
 assert.equal((await as(other,'select count(*)::int n from public.student_profiles'))[0].n,0);
});
