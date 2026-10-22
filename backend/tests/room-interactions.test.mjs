import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
test('room reactions, pins, reminder recipients and status persist with member access and retry safety',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  const root=new URL('../supabase/migrations/',import.meta.url);for(const f of (await readdir(root)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(f,root),'utf8'));
  const [owner,member,outsider]=[randomUUID(),randomUUID(),randomUUID()];for(const id of [owner,member,outsider]){await db.query('insert into auth.users values($1)',[id]);await db.query("insert into auth.identities values($1,'google')",[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student','UTC')",[id]);}
  const rpc=(actor,fn,action,args={})=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');return(await tx.query(`select public.${fn}($1,$2) value`,[action,JSON.stringify(args)])).rows[0].value;});
  const rooms=(action,args,actor=owner)=>rpc(actor,'mobile_rooms_api',action,args),collab=(action,args,actor=owner)=>rpc(actor,'mobile_collaboration_api',action,args),detail=(action,args,actor=owner)=>rpc(actor,'mobile_room_details',action,args);
  const room=await rooms('create',{id:randomUUID(),operation:randomUUID(),name:'Pakistan Studies Project',subject:'PAK201',due:'2099-11-20T12:00:00Z',timezone:'UTC'});
  const {token}=await rooms('invite',{room:room.id});await rooms('join',{token,operation:randomUUID()},member);
  const message=await collab('send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Hello group'});
  const reaction={room:room.id,id:message.id,emoji:'👍',active:true,operation:randomUUID()};await detail('react',reaction);await detail('react',reaction);await detail('react',{...reaction,operation:randomUUID()},member);
  let counts=await detail('reactions',{room:room.id,ids:[message.id]});assert.equal(counts[0].count,2);assert.equal(counts[0].mine,true);
  await detail('react',{...reaction,active:false,operation:randomUUID()});counts=await detail('reactions',{room:room.id,ids:[message.id]});assert.equal(counts[0].count,1);assert.equal(counts[0].mine,false);
  await assert.rejects(detail('react',{...reaction,operation:randomUUID()},outsider),/membership ended/);
  await assert.rejects(detail('react',{...reaction,emoji:'unsupported',operation:randomUUID()}),/supported reaction/);
  await assert.rejects(detail('react',{...reaction,active:false}),/Retry changed/);
  await db.query('update public.mobile_room_messages set hidden=true where id=$1',[message.id]);assert.equal((await detail('reactions',{room:room.id,ids:[message.id]})).length,0);
  const resource=await collab('resource',{room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,kind:'note',title:'Outline',body:'Content',url:''});
  const pinned=await detail('pin-resource',{room:room.id,id:resource.id,revision:resource.revision,pinned:true,operation:randomUUID()});assert.equal(pinned.pinned_by,owner);
  await assert.rejects(detail('pin-resource',{room:room.id,id:resource.id,revision:resource.revision,pinned:false,operation:randomUUID()}),/changed/);
  const unpinned=await detail('pin-resource',{room:room.id,id:resource.id,revision:pinned.revision,pinned:false,operation:randomUUID()});assert.equal(unpinned.pinned_by,null);
  const draft={room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,kind:'Meeting',title:'Research check-in',due:new Date(Date.now()-1000).toISOString(),timezone:'UTC',task_id:null,notes:'',location:'',url:'',cancelled:false,assignees:[member]};
  const reminder=await detail('save-reminder',draft);assert.equal((await detail('save-reminder',draft)).revision,1);
  assert.equal((await collab('alerts',{})).length,0);assert.equal((await collab('alerts',{},member)).length,1);
  const completed=await detail('reminder-status',{room:room.id,id:reminder.id,revision:1,status:'completed',operation:randomUUID()});assert.ok(completed.completed_at);assert.equal((await collab('alerts',{},member)).length,0);
  const reopened=await detail('reminder-status',{room:room.id,id:reminder.id,revision:2,status:'active',operation:randomUUID()});assert.equal(reopened.completed_at,null);assert.equal(reopened.cancelled,false);
  await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,member]);await assert.rejects(detail('reactions',{room:room.id,ids:[message.id]},member),/membership ended/);
 }finally{await db.close();}
});
