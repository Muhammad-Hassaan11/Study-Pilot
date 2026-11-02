import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

test('profile photos are shared only with club and room mates, and only admins change club images',async()=>{
 const db=new PGlite();try{
  // auth.users carries Google metadata here so the Google photo path is exercised.
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
   create schema storage;create table storage.objects(bucket_id text,name text,metadata jsonb);`);
  const root=new URL('../supabase/migrations/',import.meta.url);
  for(const f of (await readdir(root)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(f,root),'utf8'));
  const user=async(name,photo)=>{const id=randomUUID();await db.query('insert into auth.users values($1,$2)',[id,JSON.stringify(photo?{avatar_url:photo}:{})]);await db.query("insert into auth.identities values($1,'google')",[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,$2,'UTC')",[id,name]);return id;};
  const call=(actor,fn,action,args={})=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return(await tx.query(`select public.${fn}($1,$2) value`,[action,JSON.stringify(args)])).rows[0].value;});
  const profile=(actor,action,args)=>call(actor,'mobile_profile_api',action,args),clubs=(actor,action,args)=>call(actor,'mobile_clubs_api',action,args);
  const object=(bucket,path,size)=>db.query('insert into storage.objects values($1,$2,$3)',[bucket,path,JSON.stringify({size})]);
  const google='https://lh3.googleusercontent.com/a/photo-ali=s96-c';
  const [ali,sara,omar,stranger]=[await user('Ali',google),await user('Sara'),await user('Omar','https://evil.example.com/x.png'),await user('Stranger',google)];

  // Google photo by default; a non-Google URL is ignored.
  assert.equal((await profile(ali,'me')).googleUrl,google);
  assert.equal((await profile(omar,'me')).googleUrl,null);
  assert.deepEqual((await profile(ali,'photos',{users:[ali]}))[ali],{kind:'google',url:google});

  // Visible to club mates, not to strangers.
  const club=randomUUID();await clubs(ali,'create',{id:club,operation:randomUUID(),name:'Code Crew',category:'coding'});
  const {token}=await clubs(ali,'invite',{club});await clubs(sara,'join',{token,operation:randomUUID()});
  assert.deepEqual((await profile(sara,'photos',{users:[ali]}))[ali],{kind:'google',url:google});
  assert.equal((await profile(stranger,'photos',{users:[ali]}))[ali],null);

  // An uploaded photo replaces the Google one and must be the student's own finished upload.
  const mine=`${ali}/${randomUUID()}.jpg`;
  await assert.rejects(profile(ali,'set-photo',{path:mine}),/not finished/);
  await assert.rejects(profile(ali,'set-photo',{path:`${sara}/${randomUUID()}.jpg`}),/Upload the photo first/);
  const big=`${ali}/${randomUUID()}.jpg`;await object('profile-photos',big,3000000);
  await assert.rejects(profile(ali,'set-photo',{path:big}),/2 MB/);
  await object('profile-photos',mine,200000);
  assert.equal((await profile(ali,'set-photo',{path:mine})).replaced,null);
  assert.deepEqual((await profile(sara,'photos',{users:[ali]}))[ali],{kind:'custom',path:mine});
  await profile(ali,'use-google',{on:false});await profile(ali,'remove-photo');
  assert.equal((await profile(sara,'photos',{users:[ali]}))[ali],null,'no upload and Google switched off shows initials');
  await profile(ali,'use-google',{on:true});

  // Room mates see each other too; leaving every shared space ends access.
  const room=await call(omar,'mobile_rooms_api','create',{id:randomUUID(),operation:randomUUID(),name:'Project',subject:'CS101',due:'2099-11-20T12:00:00Z',timezone:'UTC'});
  const invite=(await call(omar,'mobile_rooms_api','invite',{room:room.id})).token;await call(ali,'mobile_rooms_api','join',{token:invite,operation:randomUUID()});
  assert.ok((await profile(omar,'photos',{users:[ali]}))[ali]);
  await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,ali]);
  assert.equal((await profile(omar,'photos',{users:[ali]}))[ali],null);
  await clubs(ali,'remove-member',{club,operation:randomUUID(),user:sara});
  assert.equal((await profile(sara,'photos',{users:[ali]}))[ali],null);

  // Club images: admins only, path inside the club, size checked, shown on the card.
  await clubs(sara,'join',{token,operation:randomUUID()});
  const cover=`${club}/${randomUUID()}.jpg`;await object('club-media',cover,900000);
  await assert.rejects(clubs(sara,'set-image',{club,operation:randomUUID(),kind:'cover',path:cover}),/Only club admins/);
  await assert.rejects(clubs(ali,'set-image',{club,operation:randomUUID(),kind:'cover',path:`${randomUUID()}/${randomUUID()}.jpg`}),/this club/);
  const set=await clubs(ali,'set-image',{club,operation:randomUUID(),kind:'cover',path:cover});
  assert.equal(set.coverPath,cover);assert.equal(set.replaced,null);
  assert.equal((await clubs(sara,'list'))[0].coverPath,cover);
  const cleared=await clubs(ali,'set-image',{club,operation:randomUUID(),kind:'cover',path:null});
  assert.equal(cleared.coverPath,null);assert.equal(cleared.replaced,cover);
  assert.equal((await clubs(sara,'read',{club})).name,'Code Crew','other actions still reach the clubs core');
 }finally{await db.close();}
});
