import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
test('private writing: owner isolation, idempotency, conflict preservation, deletion',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 const root=new URL('../supabase/migrations/',import.meta.url);for(const name of (await readdir(root)).filter(n=>n.endsWith('.sql')).sort())await db.exec(await readFile(new URL(name,root),'utf8'));
 const owner=randomUUID(),other=randomUUID();for(const id of [owner,other]){await db.query('insert into auth.users values($1)',[id]);await db.query("insert into auth.identities values($1,'google')",[id]);}
 const call=(actor,name,change)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return (await tx.query(`select public.${name}($1) value`,[JSON.stringify(change)])).rows[0].value;});
 const journal={id:randomUUID(),owner,date:'2026-10-17',title:'Family',body:'Dinner with family',tags:[],mood:'',courseId:'',attachments:[],draft:false,aiAssisted:false,createdAt:Date.now(),updatedAt:Date.now(),revision:1,baseRevision:0,operation:randomUUID()};
 assert.equal((await call(owner,'mutate_mobile_journal',journal)).entry.body,journal.body);
 assert.equal((await call(owner,'mutate_mobile_journal',journal)).entry.body,journal.body);
 await assert.rejects(call(other,'mutate_mobile_journal',journal));
 const update={...journal,body:'An evening walk',revision:2,baseRevision:1,operation:randomUUID()};await call(owner,'mutate_mobile_journal',update);
 const conflict=await call(owner,'mutate_mobile_journal',{...update,body:'Other version',operation:randomUUID()});assert.equal(conflict.conflict,true);assert.equal(conflict.entry.body,update.body);
 const hidden=await db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[other]);await tx.exec('set local role authenticated');return tx.query('select * from public.mobile_journal_entries');});assert.equal(hidden.rows.length,0);
 await call(owner,'mutate_mobile_journal',{...update,revision:3,baseRevision:2,deleted:true,operation:randomUUID()});assert.equal((await db.query('select document from public.mobile_journal_entries')).rows[0].document.body,'');
 const note={id:randomUUID(),owner,courseId:randomUUID(),title:'Original note',content:'Keep me',category:'Other',pinned:true,draft:false,aiAssisted:false,noteDate:'2026-10-17',createdAt:Date.now(),updatedAt:Date.now(),revision:1,baseRevision:0,operation:randomUUID()};
 await call(owner,'mutate_mobile_note',note);const noteConflict=await call(owner,'mutate_mobile_note',{...note,content:'Conflicting text',operation:randomUUID()});assert.equal(noteConflict.conflict,true);assert.equal(noteConflict.entry.content,'Keep me');assert.equal((await db.query('select count(*)::int n from public.mobile_course_notes')).rows[0].n,1);
 }finally{await db.close();}
});
