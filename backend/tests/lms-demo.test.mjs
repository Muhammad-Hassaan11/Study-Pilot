import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Class codes of the LMS demo (spec 031, Task 9): all migrations run in order, then calls run as `authenticated`.
const FILE='202612120001_lms_demo.sql';
let db,earlier;
const tables=async()=>(await db.query(`select c.relname,c.relacl::text acl,(select count(*)::int from pg_attribute a where a.attrelid=c.oid) cols,
 (select count(*)::int from pg_trigger t where t.tgrelid=c.oid and not t.tgisinternal) triggers from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' and c.relname not like 'lms_demo%' order by 1`)).rows;
before(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create table auth.identities(user_id uuid references auth.users(id) on delete cascade,provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
  alter default privileges in schema public grant all on tables to anon,authenticated;alter default privileges in schema public grant execute on functions to anon,authenticated;`);
 const root=new URL('../supabase/migrations/',import.meta.url);
 for(const f of (await readdir(root)).filter(f=>f.endsWith('.sql')).sort()){
  if(f===FILE)earlier=await tables();
  await db.exec(await readFile(new URL(f,root),'utf8'));
  if(f===FILE)assert.deepEqual(await tables(),earlier,'existing tables are not touched');
 }
});
after(()=>db.close());

const user=async(google=true)=>{const id=randomUUID();await db.query('insert into auth.users values($1,$2)',[id,'secret-mail@example.com']);
 if(google)await db.query("insert into auth.identities values($1,'google')",[id]);
 await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Secret Name','UTC')",[id]);return id;};
const as=(actor,work,role='authenticated')=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor??'']);await tx.exec('set local role '+role);return work(tx);});
const call=(sql,values=[])=>actor=>as(actor,async tx=>(await tx.query(`select public.${sql} value`,values)).rows[0].value);
const mine=actor=>call('lms_demo_class()')(actor);
const save=(actor,item)=>call('lms_demo_save($1::jsonb)',[JSON.stringify(item)])(actor);
const remove=(actor,ids)=>call('lms_demo_remove($1::text[])',[ids])(actor);
const read=(actor,code,since=0)=>call('lms_demo_read($1,$2)',[code,since])(actor);
const refused=(work,hint,code='22023')=>assert.rejects(work,e=>{assert.equal(e.code,code,e.message);if(hint)assert.equal(e.hint,hint,e.message);return true;});
const DUE=Date.UTC(2027,0,10);
const work=(id='a1',more={})=>({id,courseId:'cs110-t',week:14,type:'assignment',title:'Assignment 3',note:'Read first.',opens:null,due:DUE,marks:10,
 fileTypes:['pdf','docx'],allowLate:false,group:null,hasFile:false,quiz:null,...more});
const ask=(id='q1',more={})=>({id,kind:'choice',text:'What is the last index?',options:['6','7'],marks:1,...more});
const quiz=(id='z1',questions=[ask(),ask('q2',{kind:'truefalse',options:[]}),ask('q3',{kind:'short',options:[]})],more={})=>
 work(id,{type:'quiz',fileTypes:[],quiz:{minutes:10,questions},...more});
const notice=(id='n1',more={})=>work(id,{type:'notice',title:'New: Assignment 3',due:null,marks:null,fileTypes:[],...more});
const wrongFor=code=>{let n=Number(code);return()=>String(n=n>=999999?100000:n+1);};

test('a code has 6 digits, is made once and differs between teachers',async()=>{
 const codes=new Set();
 for(let i=0;i<40;i++){const t=await user(),c=await mine(t);assert.match(c.code,/^[1-9][0-9]{5}$/);assert.deepEqual(c.ids,[]);assert.deepEqual(await mine(t),c);codes.add(c.code);}
 assert.equal(codes.size,40);
 const [a,b]=(await db.query('select owner,code from public.lms_demo_classes limit 2')).rows;
 await assert.rejects(db.query('update public.lms_demo_classes set code=$1 where owner=$2',[a.code,b.owner]),/unique/);
});

test('publish, replace, read by code, read since a version, and remove',async()=>{
 const [teacher,student]=[await user(),await user()];
 const first=await save(teacher,work());
 const code=first.code;assert.equal((await mine(teacher)).code,code,'publishing makes the class');
 const seen=await read(student,code);
 assert.equal(seen.status,'ok');assert.equal(seen.version,first.version);
 const {publishedAt,...body}=seen.items[0];assert.deepEqual(body,work());assert.ok(Math.abs(publishedAt-Date.now())<600000);
 assert.equal((await save(teacher,work())).version,first.version,'a retry changes nothing');
 const none=await read(student,code,seen.version);assert.deepEqual(none.items,[]);assert.deepEqual(none.ids,['a1']);

 await save(teacher,quiz());const third=await save(teacher,notice());
 const more=await read(student,code,seen.version);
 assert.deepEqual(more.ids,['a1','z1','n1']);assert.deepEqual(more.items.map(i=>i.id),['z1','n1']);
 assert.deepEqual(more.items[0].quiz,quiz().quiz);

 await save(teacher,work('a1',{title:'Changed'}));
 const changed=await read(student,code,third.version);
 assert.deepEqual(changed.items.map(i=>i.title),['Changed']);assert.deepEqual(changed.ids,['a1','z1','n1'],'a replaced item keeps its place');

 const left=await remove(teacher,['a1','not-there']);assert.deepEqual(left.ids,['z1','n1']);assert.ok(left.version>changed.version);
 assert.equal((await remove(teacher,['a1'])).version,left.version,'removing again changes nothing');
 const gone=await read(student,code,changed.version);assert.deepEqual(gone.items,[]);assert.deepEqual(gone.ids,['z1','n1']);
 assert.equal((await read(student,code,left.version+9999)).items.length,2,'an unknown newer version gets everything');
 assert.equal((await read(student,code,null)).items.length,2);assert.equal((await read(student,code,-5)).items.length,2);
 await refused(remove(teacher,null),'BAD_IDS');await refused(remove(teacher,Array(51).fill('x')),'BAD_IDS');
 assert.deepEqual(await remove(student,['z1']),{code:null,version:null,ids:[]},'no class is made by removing');
});

test('one account cannot change or remove the class of another',async()=>{
 const [teacher,other,student]=[await user(),await user(),await user()];
 const {code}=await save(teacher,work());
 const theirs=await save(other,work('a1',{title:'Other'}));assert.notEqual(theirs.code,code);
 await remove(other,['a1']);
 assert.deepEqual((await read(student,code)).items.map(i=>i.title),['Assignment 3']);
});

test('no name, email or account id is returned',async()=>{
 const [teacher,student]=[await user(),await user()];const {code}=await save(teacher,quiz());
 const text=JSON.stringify([await read(student,code),await mine(teacher),await save(teacher,work()),await remove(teacher,[])]);
 for(const word of [teacher,student,'Secret','secret','owner','email'])assert.ok(!text.includes(word),word);
 assert.deepEqual(Object.keys(await read(student,code)).sort(),['ids','items','status','version']);
});

test('at most 50 items and 32 KB for each item',async()=>{
 const teacher=await user();let last;
 for(let i=0;i<50;i++)last=await save(teacher,work('i'+i));
 assert.equal(last.ids.length,50);assert.deepEqual(last.ids,[...Array(50)].map((_,i)=>'i'+i));
 await refused(save(teacher,work('i50')),'CLASS_FULL');
 await save(teacher,work('i3',{title:'Replace still works'}));
 await remove(teacher,['i0']);await save(teacher,work('i50'));

 const long=n=>[...Array(n)].map((_,i)=>ask('q'+i,{text:'x'.repeat(480),options:['a'.repeat(200),'b'.repeat(200)]}));
 const big=await user();await save(big,quiz('z',long(30)));
 await refused(save(big,quiz('z2',long(40))),'ITEM_TOO_LARGE');
 assert.equal((await mine(big)).ids.length,1);
});

test('correct answers are refused at every depth',async()=>{
 const t=await user();
 await refused(save(t,work('a',{correct:'7'})),'HAS_ANSWERS');
 await refused(save(t,quiz('z',[ask('q',{correct:'7'})])),'HAS_ANSWERS');
 await refused(save(t,quiz('z',[ask('q',{options:['6',{correct:true}]})])),'HAS_ANSWERS');
 await refused(save(t,{...quiz(),quiz:{minutes:1,questions:[ask()],correct:{q1:'7'}}}),'HAS_ANSWERS');
 await refused(save(t,work('a',{note:[[{x:{correct:null}}]]})),'HAS_ANSWERS');
 // Other names, and an expected answer hidden in the options of a short question.
 await refused(save(t,quiz('z',[ask('q',{Correct:'7'})])),'BAD_QUESTION');
 await refused(save(t,quiz('z',[ask('q',{reviewed:true})])),'BAD_QUESTION');
 await refused(save(t,quiz('z',[ask('q',{kind:'short',options:['loop']})])),'BAD_QUESTION');
 assert.equal((await db.query('select 1 from public.lms_demo_classes where owner=$1',[t])).rows.length,0,'nothing was saved');
});

test('a wrong shape is refused with a clear code, never a type error',async()=>{
 const t=await user();
 for(const v of [null,1,'x',[],true])await refused(save(t,v),'BAD_ITEM');
 await refused(call('lms_demo_save(null)')(t),'BAD_ITEM');
 const {note,...missing}=work();await refused(save(t,missing),'BAD_ITEM');
 await refused(save(t,work('a',{attachment:{uri:'file:///x'}})),'BAD_ITEM');
 const junk=[undefined,'',' ',-1,1.5,1e300,'x'.repeat(6000),{},[],[1],{a:1},true,null];
 // Values from the list that are right for a field.
 const fine={note:['',' '],opens:[null],marks:[null],allowLate:[true],group:[null],hasFile:[true],quiz:[null]};
 for(const key of Object.keys(work()))for(const v of junk){
  if(v===undefined||(fine[key]??[]).includes(v))continue;
  await refused(save(t,work('a',{[key]:v})),'BAD_ITEM');
 }
 for(const more of [{id:'a b'},{id:'a\n'},{id:'x'.repeat(101)},{week:31},{title:'x'.repeat(161)},{note:'x'.repeat(5001)},{marks:0},{marks:1001},{opens:DUE},
  {type:'material'},{group:'Group A'},{fileTypes:['exe']},{fileTypes:[['pdf']]},{quiz:{minutes:1,questions:[ask()]}}])await refused(save(t,work('a',more)),'BAD_ITEM');
 for(const more of [{quiz:null},{fileTypes:['pdf']},{quiz:{}},{quiz:{minutes:0,questions:[ask()]}},{quiz:{minutes:181,questions:[ask()]}},{quiz:{minutes:5,questions:[]}},
  {quiz:{minutes:5,questions:'x'}},{quiz:{minutes:5,questions:[...Array(51)].map((_,i)=>ask('q'+i))}}])await refused(save(t,quiz('z',undefined,more)),'BAD_ITEM');
 for(const q of [null,1,[],{},ask('q',{id:1}),ask('q',{kind:'essay'}),ask('q',{kind:null}),ask('q',{kind:['choice']}),ask('q',{text:' '}),ask('q',{text:'x'.repeat(501)}),ask('q',{marks:0}),ask('q',{marks:'1'}),ask('q',{marks:101}),
  ask('q',{options:null}),ask('q',{options:['1']}),ask('q',{options:[...'1234567']}),ask('q',{options:['1',' ']}),ask('q',{options:['1',2]}),ask('q',{options:['1','1 ']}),ask('q',{kind:'truefalse'})])
  await refused(save(t,quiz('z',[q])),'BAD_QUESTION');
 await refused(save(t,quiz('z',[ask(),ask()])),'BAD_QUESTION');
 // The edges that the app allows.
 await save(t,work('-_Az09',{title:'x'.repeat(160),note:'x'.repeat(5000),marks:1000,opens:DUE-1,due:DUE}));
 await save(t,work('p',{type:'project',group:'Group A',hasFile:true,marks:null}));
 await save(t,notice(randomUUID()+'-notice',{title:'New: '+'x'.repeat(160),group:'Group A'}));
 await save(t,quiz('z',[...Array(50)].map((_,i)=>ask('q'+i))));
});

test('30 wrong codes in an hour, then even the right code has to wait',async()=>{
 const [teacher,student,friend]=[await user(),await user(),await user()];const {code}=await save(teacher,work());
 for(const bad of [null,'','12345','1234567','12 345','abcdef','123456\n','١٢٣٤٥٦',"' or 1=1"])await refused(read(student,bad),'BAD_CODE');
 const taken=new Set((await db.query('select code from public.lms_demo_classes')).rows.map(r=>r.code));
 const next=wrongFor(code),wrong=()=>{let c;do c=next();while(taken.has(c));return c;};
 const ended=wrong();for(let i=0;i<60;i++)assert.deepEqual(await read(student,ended),{status:'not-found'});
 assert.equal((await read(student,code)).status,'ok','the same wrong code counts once');
 for(let i=0;i<29;i++)assert.equal((await read(student,wrong())).status,'not-found');
 const stop=await read(student,code);assert.equal(stop.status,'limited');assert.ok(Math.abs(stop.retryAt-Date.now()-3600000)<120000);
 assert.deepEqual(Object.keys(stop).sort(),['retryAt','status']);
 assert.equal((await read(student,wrong())).status,'limited');
 assert.equal((await read(friend,code)).status,'ok','others are not affected');
 await db.query("update public.lms_demo_wrong_codes set at=at-interval '61 minutes' where owner=$1",[student]);
 assert.equal((await read(student,code)).status,'ok');
 assert.equal((await read(student,ended)).status,'not-found');
 assert.equal((await db.query('select 1 from public.lms_demo_wrong_codes where owner=$1',[student])).rows.length,1,'old rows are removed');
});

test('a class ends 14 days after its last use',async()=>{
 const [teacher,student,other]=[await user(),await user(),await user()];const first=await save(teacher,work());
 const age=days=>db.query("update public.lms_demo_classes set used_at=now()-make_interval(days=>$2) where owner=$1",[teacher,days]);
 await age(13);assert.equal((await read(student,first.code)).status,'ok');
 assert.ok((await db.query("select used_at>now()-interval '1 minute' fresh from public.lms_demo_classes where owner=$1",[teacher])).rows[0].fresh,'reading is a use');
 await age(13);assert.equal((await mine(teacher)).code,first.code);
 await age(14);assert.equal((await read(student,first.code)).status,'not-found');
 await mine(other);
 assert.equal((await db.query('select 1 from public.lms_demo_items where owner=$1',[teacher])).rows.length,0,'the rows are removed');
 assert.deepEqual(await remove(teacher,['a1']),{code:null,version:null,ids:[]});
 const again=await mine(teacher);assert.deepEqual(again.ids,[]);assert.notEqual(again.code,first.code);assert.ok(again.version>first.version,'newer than any old version');
});

test('account deletion removes the class, its items and the wrong codes',async()=>{
 const [teacher,student]=[await user(),await user()];const {code}=await save(teacher,work());
 await read(teacher,code==='100000'?'100001':'100000');
 await db.query('delete from auth.users where id=$1',[teacher]);
 for(const t of ['classes','items','wrong_codes'])assert.equal((await db.query(`select 1 from public.lms_demo_${t} where owner=$1`,[teacher])).rows.length,0,t);
 assert.equal((await read(student,code)).status,'not-found');
});

test('signed-out and ungated accounts are refused, and nothing is reachable directly',async()=>{
 const [teacher,guest]=[await user(),await user(false)];const {code}=await save(teacher,work());
 const all=[mine,a=>save(a,work()),a=>remove(a,['a1']),a=>read(a,code)];
 for(const f of all){await refused(f(guest),null,'28000');await refused(f(null),null,'28000');}
 for(const sql of ['lms_demo_class()',"lms_demo_save('{}')","lms_demo_remove('{}')","lms_demo_read('100000')"])
  await refused(as(teacher,tx=>tx.query('select public.'+sql),'anon'),null,'42501');
 for(const role of ['authenticated','anon'])for(const t of ['classes','items','wrong_codes'])
  for(const sql of [`select * from public.lms_demo_${t}`,`delete from public.lms_demo_${t}`,`update public.lms_demo_${t} set owner=owner`,`insert into public.lms_demo_${t} default values`])
   await refused(as(teacher,tx=>tx.query(sql),role),null,'42501');
 const open=(await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'lms\\_demo\\_%' and has_function_privilege('authenticated',p.oid,'execute') order by 1`)).rows.map(r=>r.proname);
 assert.deepEqual(open,['lms_demo_class','lms_demo_read','lms_demo_remove','lms_demo_save']);
 const loose=(await db.query(`select p.proname from pg_proc p where p.proname like 'lms\\_demo\\_%' and not coalesce(p.proconfig,'{}')@>array['search_path=""']`)).rows;
 assert.deepEqual(loose,[]);
 assert.equal((await db.query("select 1 from pg_class where relname in ('lms_demo_classes','lms_demo_items','lms_demo_wrong_codes') and relrowsecurity")).rows.length,3);
});
