import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
let db;
const owner=randomUUID(),other=randomUUID(),period=randomUUID(),course=randomUUID();
const invoke=(module,change,user=owner)=>db.transaction(async tx=>{
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
  await tx.exec('set local role authenticated');
  return (await tx.query(`select public.mutate_mobile_${module}($1::jsonb) value`,[JSON.stringify(change)])).rows[0].value;
});
const change=(kind,id,revision,extra)=>({kind,id,revision,operation:randomUUID(),...extra});
before(async()=>{
  db=new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.seed_test_google() returns trigger language plpgsql as $$ begin insert into auth.identities values(new.id,'google');return new;end;$$;create trigger test_google after insert on auth.users for each row execute function auth.seed_test_google();
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  const dir=new URL('../supabase/migrations/',import.meta.url);
  // Run the entire deployment order, including replacements, rather than cherry-picking room SQL.
  for(const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(name,dir),'utf8'));
  for(const id of [owner,other])await db.query('insert into auth.users values($1)',[id]);
});
after(async()=>{await db?.close();});
test('fresh migration chain: courses, future-only attendance defaults, retries and ownership',async()=>{
  const create=change('period',period,0,{draft:{name:'Fall',start:'',end:''}});
  let data=await invoke('academics',create);assert.deepEqual(await invoke('academics',create),data);
  data=await invoke('academics',change('defaultAttendance','default',1,{value:'75'}));
  const draft={name:'Calculus',code:'MATH',credits:'3',color:'',periodId:period};
  data=await invoke('academics',change('course',course,2,{draft}));assert.equal(data.courses[0].attendanceRequirement,'75');
  data=await invoke('academics',change('defaultAttendance','default',3,{value:'80'}));
  data=await invoke('academics',change('course',course,4,{draft:{...draft,name:'Calculus II'}}));assert.equal(data.courses[0].attendanceRequirement,'75');
  await assert.rejects(invoke('academics',change('requirement',course,5,{value:'101'})),/Invalid requirement/);
  await assert.rejects(invoke('academics',change('course',course,0,{draft})),/changed/);
  await assert.rejects(invoke('academics',change('requirement',course,0,{value:'75'}),other),/unavailable/);
});
test('attendance RPC records, corrects and clears one occurrence; denies future and foreign writes',async()=>{
  const id=randomUUID();
  await invoke('planner',change('class',id,0,{from:'2020-01-01',draft:{courseId:course,periodId:period,days:[0,1,2,3,4,5,6],start:'09:00',end:'10:00',timezone:'UTC',room:'B-204',fold:'',cancelled:false}}));
  const mark=change('attendance',id,1,{date:'2020-01-02',status:'Attended'});
  let saved=await invoke('planner',mark);assert.deepEqual(await invoke('planner',mark),saved);
  saved=await invoke('planner',change('attendance',id,2,{date:'2020-01-02',status:'Missed'}));
  assert.equal(saved.attendance[id+':2020-01-02'].status,'Missed');
  saved=await invoke('planner',change('attendance',id,3,{date:'2020-01-02',status:'Unmarked'}));
  assert.equal(saved.attendance[id+':2020-01-02'].status,'Unmarked');
  assert.equal(Object.keys(saved.attendance).length,1);
  await assert.rejects(invoke('planner',change('attendance',id,4,{date:'2099-01-02',status:'Attended'})),/Only started/);
  await assert.rejects(invoke('planner',mark,other),/courses first|unavailable/);
});
test('grading RPC validates bands and marks, preserves versions and rejects stale edits',async()=>{
  const id=randomUUID();
  const draft={name:'Scale',maximum:'4',rounding:'none',bands:[{lower:'0',upper:'80',label:'B',points:'3'},{lower:'80',upper:'100',label:'A',points:'4'}]};
  const rule=change('rule',id,0,{draft,applyTo:[course]});
  let data=await invoke('grading',rule);assert.deepEqual(await invoke('grading',rule),data);
  const config={ruleId:id,unsupported:false,target:{kind:'raw',value:'80'},assessments:[{id:randomUUID(),title:'Final',type:'Final exam',maximum:'100',weight:'100',score:'80',increment:'1'}]};
  data=await invoke('grading',change('course',course,1,{draft:config}));
  assert.equal(data.courses[course].assessments[0].score,'80');
  await assert.rejects(invoke('grading',change('rule',randomUUID(),2,{draft,applyTo:[course]})),/Completed or archived/);
  await assert.rejects(invoke('grading',change('course',course,1,{draft:config})),/Reload/);
  await assert.rejects(invoke('grading',change('course',course,2,{draft:{...config,assessments:[{...config.assessments[0],score:'101'}]}})),/range/);
  await assert.rejects(invoke('grading',change('rule',randomUUID(),2,{draft:{...draft,bands:[{lower:'1',upper:'100',label:'A',points:'4'}]},applyTo:[]})),/Gap/);
  data=await invoke('grading',change('rule',randomUUID(),2,{draft,applyTo:[]}));
  assert.equal(data.rules.length,2);assert.equal(data.courses[course].ruleId,id);
});
test('personal RLS denies other owners and direct writes after every migration',async()=>{
  await db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[other]);await tx.exec('set local role authenticated');
    for(const name of ['mobile_academics','mobile_planner','mobile_grading'])assert.equal((await tx.query(`select * from public.${name} where owner=$1`,[owner])).rows.length,0);
  });
  await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query('delete from public.mobile_grading where owner=$1',[owner]);}),/permission denied/);
});
