import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Stand-ins for Supabase schemas the clubs migration talks to.
const stubs=`create schema net;create table net.sent(url text,body jsonb);
 create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds int default 2000) returns bigint
 language sql as $$insert into net.sent values(url,body) returning 1::bigint$$;
 create schema realtime;create table realtime.messages(topic text not null,extension text not null,event text,payload jsonb,private boolean);
 alter table realtime.messages enable row level security;grant usage on schema realtime to authenticated;grant select on realtime.messages to authenticated;
 create function realtime.topic() returns text language sql stable as $$select nullif(current_setting('realtime.topic',true),'')$$;
 grant execute on function realtime.topic() to authenticated;
 create function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language sql as
  $$insert into realtime.messages(topic,extension,event,payload,private) values(topic,'broadcast',event,payload,private)$$;
 create schema storage;create table storage.objects(bucket_id text,name text,metadata jsonb);`;

async function setup(){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;${stubs}`);
 const root=new URL('../supabase/migrations/',import.meta.url);
 for(const f of (await readdir(root)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(f,root),'utf8'));
 const user=async(name='Student',google=true)=>{const id=randomUUID();await db.query('insert into auth.users values($1)',[id]);if(google)await db.query("insert into auth.identities values($1,'google')",[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,$2,'UTC')",[id,name]);return id;};
 const as=(actor,work)=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return work(tx);});
 const api=(actor,action,args={})=>as(actor,async tx=>(await tx.query('select public.mobile_clubs_api($1,$2) value',[action,JSON.stringify(args)])).rows[0].value);
 const op=()=>randomUUID();
 return {db,user,as,api,op};
}

test('clubs: create, invite, the 50-member cap, roles and membership checks',async()=>{
 const {db,user,api,op}=await setup();try{
  const [owner,admin,member,outsider]=[await user('Ali'),await user('Sara'),await user('Omar'),await user('Out')];
  const id=randomUUID(),create={id,operation:op(),name:'Code Crew',category:'coding',description:'Build small projects together',rules:'Be kind'};
  const club=await api(owner,'create',create);
  assert.equal(club.name,'Code Crew');assert.equal(club.role,'owner');assert.equal(club.members,1);assert.equal(club.rules,'Be kind');
  assert.deepEqual(await api(owner,'create',create),club,'a retry returns the first result');
  await assert.rejects(api(owner,'create',{...create,name:'Changed'}),/Retry changed/);
  await assert.rejects(api(owner,'create',{id:randomUUID(),operation:op(),name:'Bad',category:'cooking'}));

  const {token}=await api(owner,'invite',{club:id});
  const preview=await api(outsider,'preview',{token});assert.equal(preview.name,'Code Crew');assert.equal(preview.members,1);assert.equal(preview.joined,false);
  await api(admin,'join',{token,operation:op()});await api(member,'join',{token,operation:op()});
  await assert.rejects(api(outsider,'read',{club:id}),/membership ended/);
  await assert.rejects(api(outsider,'messages',{club:id}),/membership ended/);
  assert.equal((await api(member,'list')).length,1);assert.equal((await api(outsider,'list')).length,0);

  // Roles: only the owner promotes; members cannot moderate; the owner is protected.
  await assert.rejects(api(member,'role',{club:id,operation:op(),user:admin,role:'admin'}),/Only club admins/);
  await api(owner,'role',{club:id,operation:op(),user:admin,role:'admin'});
  await assert.rejects(api(admin,'role',{club:id,operation:op(),user:member,role:'admin'}),/Only the club owner/);
  await assert.rejects(api(admin,'remove-member',{club:id,operation:op(),user:owner}),/owner cannot/);
  await api(admin,'pin',{club:id,operation:op(),text:'Practice moved to Friday'});
  const read=await api(member,'read',{club:id});assert.equal(read.pinned.text,'Practice moved to Friday');assert.equal(read.pinned.by,'Sara');
  assert.deepEqual(read.memberList.map(m=>m.role),['owner','admin','member']);
  await api(admin,'remove-member',{club:id,operation:op(),user:member});
  await assert.rejects(api(member,'read',{club:id}),/membership ended/);

  // Rotating the invite stops the old link.
  await api(admin,'rotate-invite',{club:id,operation:op()});
  await assert.rejects(api(member,'preview',{token}),/invalid/);
  const fresh=(await api(owner,'invite',{club:id})).token;assert.notEqual(fresh,token);

  // Capacity: 50 members, the 51st is refused.
  for(let i=await db.query('select count(*)::int n from public.mobile_club_members where club_id=$1',[id]).then(r=>r.rows[0].n);i<50;i++)await api(await user('M'+i),'join',{token:fresh,operation:op()});
  await assert.rejects(api(outsider,'join',{token:fresh,operation:op()}),/full \(50 members\)/);
  assert.equal((await api(outsider,'preview',{token:fresh})).full,true);
 }finally{await db.close();}
});

test('clubs: chat, polls, reactions, unread counts, events with RSVP and reports',async()=>{
 const {db,user,api,op}=await setup();try{
  const [owner,member]=[await user('Ali'),await user('Sara')];const id=randomUUID();
  await api(owner,'create',{id,operation:op(),name:'Strings & Chords',category:'music'});
  const {token}=await api(owner,'invite',{club:id});await api(member,'join',{token,operation:op()});

  const hello=await api(owner,'send',{club:id,id:randomUUID(),operation:op(),body:'Hello club'});
  assert.equal(hello.authorName,'Ali');
  assert.equal((await api(member,'list'))[0].unread,1);
  await api(member,'read-chat',{club:id});assert.equal((await api(member,'list'))[0].unread,0);
  await assert.rejects(api(member,'send',{club:id,id:randomUUID(),operation:op(),body:'x'.repeat(4001)}),/4,000/);

  const poll=await api(member,'send',{club:id,id:randomUUID(),operation:op(),kind:'poll',body:'Next song?',options:['Wonderwall','Perfect']});
  await api(owner,'vote',{club:id,id:poll.id,option:1});const voted=await api(member,'vote',{club:id,id:poll.id,option:1});
  assert.deepEqual(voted.poll.counts,[0,2]);assert.equal(voted.poll.mine,1);
  await assert.rejects(api(member,'vote',{club:id,id:poll.id,option:5}),/poll options/);
  await assert.rejects(api(member,'send',{club:id,id:randomUUID(),operation:op(),kind:'poll',body:'Bad',options:['only one']}),/2 to 6/);

  await api(member,'react',{club:id,id:hello.id,emoji:'👍',active:true});const liked=await api(owner,'react',{club:id,id:hello.id,emoji:'👍',active:true});
  assert.equal(liked.reactions[0].count,2);
  const unliked=await api(owner,'react',{club:id,id:hello.id,emoji:'👍',active:false});
  assert.equal(unliked.reactions[0].count,1,'removing my reaction keeps the others');assert.equal(unliked.reactions[0].mine,false);

  // Paging uses exact cursors.
  const page=await api(owner,'messages',{club:id});assert.equal(page.length,2);
  const older=await api(owner,'messages',{club:id,beforeAt:page[0].cursor,beforeId:page[0].id});assert.deepEqual(older.map(m=>m.id),[hello.id]);

  // Events: admins create, everyone RSVPs, the event is announced in chat and shows as next.
  const start=Date.now()+86400000,event={club:id,id:randomUUID(),operation:op(),title:'Jam session',startsAt:start,endsAt:start+5400000,timezone:'Asia/Karachi',place:'Music room'};
  await assert.rejects(api(member,'save-event',{...event,operation:op()}),/Only club admins/);
  const saved=await api(owner,'save-event',event);assert.equal(saved.title,'Jam session');
  assert.ok((await api(member,'messages',{club:id})).some(m=>m.kind==='event'&&m.event.id===event.id));
  await api(member,'rsvp',{club:id,id:event.id,status:'going'});const maybe=await api(owner,'rsvp',{club:id,id:event.id,status:'maybe'});
  assert.equal(maybe.going,1);assert.equal(maybe.maybe,1);assert.equal(maybe.mine,'maybe');assert.deepEqual(maybe.goingNames,['Sara']);
  assert.equal((await api(member,'list'))[0].nextEvent.id,event.id);
  await assert.rejects(api(owner,'save-event',{...event,operation:op(),revision:5,title:'Changed'}),/changed/);
  await assert.rejects(api(owner,'save-event',{...event,id:randomUUID(),operation:op(),endsAt:start-1}),/after it starts/);
  await api(owner,'cancel-event',{club:id,id:event.id,operation:op()});
  assert.equal((await api(member,'list'))[0].nextEvent,null);
  await assert.rejects(api(member,'rsvp',{club:id,id:event.id,status:'going'}),/unavailable/);

  // Reports: a threat hides the message right away.
  await assert.rejects(api(member,'report',{club:id,id:randomUUID(),target:hello.id,kind:'message',reason:'Threat',detail:'Scary'}),/not set up/);
  await db.query("insert into public.mobile_operator_config(operator_name,appeals_email,intake_enabled) values('StudyPilot','help@example.com',true)");
  await api(member,'report',{club:id,id:randomUUID(),target:hello.id,kind:'message',reason:'Threat',detail:'Scary'});
  const hidden=(await api(owner,'messages',{club:id})).find(m=>m.id===hello.id);assert.equal(hidden.hidden,true);assert.equal(hidden.body,'');
 }finally{await db.close();}
});

test('clubs: showcase posts, challenges and files check the uploaded object and who may remove it',async()=>{
 const {db,user,api,op}=await setup();try{
  const [owner,member,other]=[await user('Ali'),await user('Sara'),await user('Omar')];const id=randomUUID(),otherClub=randomUUID();
  await api(owner,'create',{id,operation:op(),name:'Shutterbugs',category:'photography'});
  await api(other,'create',{id:otherClub,operation:op(),name:'Other',category:'other'});
  const {token}=await api(owner,'invite',{club:id});await api(member,'join',{token,operation:op()});
  const object=async(path,size)=>db.query("insert into storage.objects values('club-media',$1,$2)",[path,JSON.stringify({size})]);

  const challenge={club:id,id:randomUUID(),operation:op(),title:'Reflections',endsAt:Date.now()+3*86400000};
  await api(owner,'save-challenge',challenge);
  const photo=`${id}/${randomUUID()}.jpg`;
  await assert.rejects(api(member,'create-post',{club:id,id:randomUUID(),operation:op(),title:'Sunset',mediaKind:'photo',mediaPath:photo}),/not finished/);
  await object(photo,2000000);
  const post=await api(member,'create-post',{club:id,id:randomUUID(),operation:op(),title:'Sunset',mediaKind:'photo',mediaPath:photo,width:1600,height:1200,challenge:challenge.id});
  assert.equal(post.mediaPath,photo);assert.equal(post.likes,0);
  const big=`${id}/${randomUUID()}.jpg`;await object(big,9000000);
  await assert.rejects(api(member,'create-post',{club:id,id:randomUUID(),operation:op(),title:'Big',mediaKind:'photo',mediaPath:big}),/8 MB/);
  const foreign=`${otherClub}/${randomUUID()}.jpg`;await object(foreign,1000);
  await assert.rejects(api(member,'create-post',{club:id,id:randomUUID(),operation:op(),title:'Elsewhere',mediaKind:'photo',mediaPath:foreign}),/Upload the file to this club/);
  const video=`${id}/${randomUUID()}.mp4`;await object(video,40000000);
  await assert.rejects(api(member,'create-post',{club:id,id:randomUUID(),operation:op(),title:'Long',mediaKind:'video',mediaPath:video,durationS:90}),/60 seconds/);
  await api(member,'create-post',{club:id,id:randomUUID(),operation:op(),title:'Tip',mediaKind:'text',caption:'Use golden hour'});

  assert.equal((await api(owner,'like',{club:id,id:post.id,active:true})).likes,1);
  const profile=await api(owner,'read',{club:id});assert.equal(profile.shared,2);assert.equal(profile.challenge.entries,1);
  assert.equal((await api(owner,'posts',{club:id,challenge:challenge.id})).length,1);

  // Only the author or an admin deletes a post; the result lists files to purge.
  const third=await user('Hira');await api(third,'join',{token,operation:op()});
  await assert.rejects(api(third,'delete-post',{club:id,id:post.id,operation:op()}),/author or an admin/);
  const removed=await api(owner,'delete-post',{club:id,id:post.id,operation:op()});assert.deepEqual(removed.paths,[photo]);
  assert.equal((await api(member,'read',{club:id})).shared,1);

  const file=`${id}/${randomUUID()}.pdf`;await object(file,300000);
  await api(member,'add-file',{club:id,id:randomUUID(),operation:op(),title:'Chord sheet',filename:'chords.pdf',fileType:'application/pdf',path:file});
  const files=await api(owner,'files',{club:id});assert.equal(files.length,1);assert.equal(files[0].size,300000);
  await assert.rejects(api(third,'remove-file',{club:id,id:files[0].id,operation:op()}),/uploader or an admin/);
  assert.deepEqual((await api(member,'remove-file',{club:id,id:files[0].id,operation:op()})).paths,[file]);
 }finally{await db.close();}
});

test('clubs: generic pushes skip muted members, signals reach members only, and owners hand over before leaving',async()=>{
 const {db,user,as,api,op}=await setup();try{
  const [owner,member,muted,outsider]=[await user('Ali'),await user('Sara'),await user('Omar'),await user('Out')];const id=randomUUID();
  await api(owner,'create',{id,operation:op(),name:'Secret Club',category:'art'});
  const {token}=await api(owner,'invite',{club:id});for(const u of [member,muted])await api(u,'join',{token,operation:op()});
  await api(muted,'mute',{club:id,muted:true});
  for(const [u,t] of [[owner,'ExponentPushToken[o]'],[member,'ExponentPushToken[m]'],[muted,'ExponentPushToken[x]']])await as(u,tx=>tx.query("select public.mobile_push_api('register',$1,'android')",[t]));
  await db.exec('delete from net.sent;delete from realtime.messages');
  await api(owner,'send',{club:id,id:randomUUID(),operation:op(),body:'Very private'});
  const sent=(await db.query('select body from net.sent')).rows;
  assert.equal(sent.length,1);assert.deepEqual(sent[0].body.map(m=>m.to),['ExponentPushToken[m]']);
  const text=JSON.stringify(sent[0].body);assert.ok(!text.includes('Very private'));assert.ok(!text.includes('Secret Club'));

  const signals=(await db.query('select topic,payload from realtime.messages')).rows;
  assert.ok(signals.some(s=>s.topic==='mobile-club:'+id&&s.payload.kind==='mobile_club_messages'));
  assert.ok(signals.every(s=>!JSON.stringify(s.payload).includes('Very private')));
  const allowed=(actor,topic='mobile-club:'+id)=>as(actor,async tx=>(await tx.query('select public.mobile_club_signal_allowed($1) ok',[topic])).rows[0].ok);
  assert.equal(await allowed(member),true);assert.equal(await allowed(outsider),false);assert.equal(await allowed(member,'mobile-club:nope'),false);

  await assert.rejects(api(owner,'leave',{club:id,operation:op()}),/owner before leaving/);
  await assert.rejects(api(member,'transfer',{club:id,operation:op(),user:member}),/Only club admins/);
  await api(owner,'transfer',{club:id,operation:op(),user:member});
  const after=await api(owner,'read',{club:id});assert.equal(after.role,'admin');assert.equal(after.ownerUserId,member);
  await api(owner,'leave',{club:id,operation:op()});
  await assert.rejects(api(owner,'read',{club:id}),/membership ended/);
  await assert.rejects(api(muted,'delete',{club:id,operation:op()}),/Only club admins/);
  await api(member,'delete',{club:id,operation:op()});
  await assert.rejects(api(member,'read',{club:id}),/membership ended/);
  assert.equal(await allowed(member),false);
  await assert.rejects(api(outsider,'preview',{token}),/invalid/);
 }finally{await db.close();}
});
