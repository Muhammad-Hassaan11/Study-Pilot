import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

test('timetable quota: service-only, atomic cap, independent users and study timezone',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create table public.student_profiles(id uuid primary key,study_timezone text);
      insert into auth.users values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into public.student_profiles values
      ('00000000-0000-4000-8000-000000000001','Pacific/Kiritimati'),
      ('00000000-0000-4000-8000-000000000002','America/Los_Angeles');`);
    await db.exec(readFileSync(new URL('../supabase/migrations/202610200001_timetable_import.sql',import.meta.url),'utf8'));
    const reserve=async(id)=> (await db.query('select reserve_timetable_import($1::uuid) as result',[id])).rows[0].result;
    const first='00000000-0000-4000-8000-000000000001',second='00000000-0000-4000-8000-000000000002';
    const results=await Promise.all(Array.from({length:8},()=>reserve(first)));
    assert.equal(results.filter(r=>r.allowed).length,3);
    assert.equal((await reserve(second)).used_today,1);
    const check=await db.query(`select local_date=(now() at time zone 'Pacific/Kiritimati')::date as correct, attempts from timetable_import_usage where user_id=$1`,[first]);
    assert.equal(check.rows[0].correct,true);assert.equal(check.rows[0].attempts,3);
    const reset=await db.query(`select ((now() at time zone 'Pacific/Kiritimati')::date+1)::timestamp at time zone 'Pacific/Kiritimati' as expected`);
    assert.equal(Date.parse(results[0].resets_at),new Date(reset.rows[0].expected).getTime());
    const permissions=await db.query(`select has_function_privilege('authenticated','public.reserve_timetable_import(uuid)','execute') as user_allowed,
      has_function_privilege('service_role','public.reserve_timetable_import(uuid)','execute') as service_allowed,
      has_table_privilege('authenticated','public.timetable_import_usage','insert') as can_insert`);
    assert.deepEqual(permissions.rows[0],{user_allowed:false,service_allowed:true,can_insert:false});
    await db.exec(`update timetable_import_usage set local_date=local_date-1 where user_id='${first}'`);
    assert.equal((await reserve(first)).used_today,1);
  }finally{await db.close();}
});
