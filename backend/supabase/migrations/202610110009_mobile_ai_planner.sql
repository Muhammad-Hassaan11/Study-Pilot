begin;
create table public.mobile_ai_conversations (
 owner uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0, messages jsonb not null default '[]', pending jsonb,
 updated_at timestamptz not null default now()
);
create table public.mobile_ai_operations (
 owner uuid not null references auth.users(id) on delete cascade, id uuid not null,
 fingerprint text not null, status text not null, result jsonb,
 before_academic jsonb, before_planner jsonb, after_academic jsonb, after_planner jsonb,
 dependencies jsonb, created_at timestamptz not null default now(), completed_at timestamptz,
 primary key(owner,id)
);
create table public.mobile_ai_usage (
 owner uuid not null references auth.users(id) on delete cascade, bucket text not null,
 calls integer not null default 0, primary key(owner,bucket)
);
create table public.mobile_ai_budget(day date primary key,calls integer not null default 0);
alter table public.mobile_ai_budget enable row level security;
revoke all on public.mobile_ai_budget from public,anon,authenticated;
create function public.mobile_ai_charge(ceiling integer) returns void language plpgsql set search_path='' as $$
declare used integer;begin
 if ceiling not between 1 and 100000 then raise exception 'AI project limit is not configured';end if;
 insert into public.mobile_ai_budget(day,calls) values(current_date,1) on conflict(day) do update set calls=public.mobile_ai_budget.calls+1 returning calls into used;
 if used>ceiling then raise exception 'The AI service daily allowance is reached. Try tomorrow.';end if;
end;$$;
revoke all on function public.mobile_ai_charge(integer) from public,anon,authenticated;
create table public.mobile_ai_media (
 owner uuid not null references auth.users(id) on delete cascade, id uuid not null,
 media text not null, bytes bytea not null, duration numeric not null check(duration>0 and duration<=60),
 transcript text, created_at timestamptz not null default now(),primary key(owner,id),check(octet_length(bytes)<=10485760)
);
create table public.mobile_ai_voice_requests(owner uuid references auth.users(id) on delete cascade,id uuid,fingerprint text not null,created_at timestamptz not null default now(),primary key(owner,id));
alter table public.mobile_ai_voice_requests enable row level security;
revoke all on public.mobile_ai_voice_requests from public,anon,authenticated;
alter table public.mobile_ai_conversations enable row level security;
alter table public.mobile_ai_operations enable row level security;
alter table public.mobile_ai_usage enable row level security;
alter table public.mobile_ai_media enable row level security;
revoke all on public.mobile_ai_conversations,public.mobile_ai_operations,public.mobile_ai_usage,public.mobile_ai_media from public,anon,authenticated;

create function public.mobile_ai_cleanup() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.mobile_ai_media m where created_at<now()-interval '30 days' or (created_at<now()-interval '1 hour' and not exists(select 1 from public.mobile_ai_conversations c cross join lateral jsonb_array_elements(c.messages) msg where c.owner=m.owner and msg->>'mediaId'=m.id::text));
 delete from public.mobile_ai_voice_requests where created_at<now()-interval '30 days';
 update public.mobile_ai_conversations set messages='[]',pending=null,revision=revision+1,updated_at=now() where updated_at<now()-interval '30 days';
 update public.mobile_ai_operations set before_academic=null,before_planner=null,after_academic=null,after_planner=null,dependencies=null where completed_at<now()-interval '10 minutes' and before_academic is not null;
 update public.mobile_ai_operations set result=null where created_at<now()-interval '30 days';
 delete from public.mobile_ai_usage where bucket<to_char(now()-interval '2 days','YYYY-MM-DD');
end;$$;

create function public.mobile_ai_client(action text,args jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid();c public.mobile_ai_conversations;o public.mobile_ai_operations;a jsonb;p jsonb;dep jsonb;v jsonb;
begin
 perform public.mobile_require_google();perform pg_advisory_xact_lock(hashtextextended(student::text,0));
 insert into public.mobile_ai_conversations(owner) values(student) on conflict do nothing;
 select * into c from public.mobile_ai_conversations where owner=student;
 if c.updated_at<now()-interval '30 days' then update public.mobile_ai_conversations set messages='[]',pending=null,revision=revision+1,updated_at=now() where owner=student returning * into c;end if;
 if action='read' then return jsonb_build_object('revision',c.revision,'messages',case when c.updated_at<now()-interval '30 days' then '[]'::jsonb else c.messages end,'pending',c.pending);end if;
 if action='status' then update public.mobile_ai_operations set status='expired' where owner=student and id=(args->>'id')::uuid and status='working' and created_at<now()-interval '2 minutes';select * into o from public.mobile_ai_operations where owner=student and id=(args->>'id')::uuid;return jsonb_build_object('status',coalesce(o.status,'missing'),'result',o.result);end if;
 if action='clear' then
  if exists(select 1 from public.mobile_ai_operations where owner=student and status='working' and created_at>now()-interval '2 minutes') then raise exception 'Check the pending save before clearing';end if;
  update public.mobile_ai_operations set status='cancelled' where owner=student and status='working';
  delete from public.mobile_ai_media where owner=student;
  delete from public.mobile_ai_voice_requests where owner=student;
  update public.mobile_ai_operations set result=jsonb_build_object('kind','answer','text','This operation was completed. Its conversation has been cleared.','items','[]'::jsonb),before_academic=null,before_planner=null,after_academic=null,after_planner=null,dependencies=null where owner=student and status in ('committed','finished','undone');
  update public.mobile_ai_conversations set messages='[]',pending=null,revision=revision+1,updated_at=now() where owner=student;
  return jsonb_build_object('revision',c.revision+1,'messages','[]'::jsonb,'pending',null);
 end if;
 if action='undo' then
  select * into o from public.mobile_ai_operations where owner=student and id=(args->>'id')::uuid for update;
  if o.status='undone' then return o.result;end if;
  if o.status is distinct from 'committed' or o.completed_at<now()-interval '10 minutes' or o.before_academic is null then raise exception 'Undo is no longer available';end if;
  select document into a from public.mobile_academics where owner=student for update;
  select document into p from public.mobile_planner where owner=student for update;
  select jsonb_build_object('grading',(select document from public.mobile_grading where owner=student),'study',(select document from public.mobile_study where owner=student)) into dep;
  if a is distinct from o.after_academic or p is distinct from o.after_planner or dep is distinct from o.dependencies then raise exception 'Your records changed after this save. Undo is unavailable.';end if;
  for v in select value from jsonb_array_elements(coalesce(p->'series','[]')) where not (o.before_planner->'series' @> jsonb_build_array(value)) loop
   if public.mobile_wall_instant(v->'versions'->-1->>'from',v->'versions'->-1->>'start',v->'versions'->-1->>'timezone',v->'versions'->-1->>'fold')<=extract(epoch from now())*1000 then raise exception 'A class may have started. Undo is unavailable.';end if;
  end loop;
  insert into public.mobile_deleted_targets(owner,target,kind)
   select student,item->>'id',kind from (
    select value item,'course' kind from jsonb_array_elements(a->'courses') where not exists(select 1 from jsonb_array_elements(o.before_academic->'courses') old where old->>'id'=value->>'id')
    union all select value,'period' from jsonb_array_elements(a->'periods') where not exists(select 1 from jsonb_array_elements(o.before_academic->'periods') old where old->>'id'=value->>'id')
    union all select value,'series' from jsonb_array_elements(p->'series') where not exists(select 1 from jsonb_array_elements(o.before_planner->'series') old where old->>'id'=value->>'id')
    union all select value,'deadline' from jsonb_array_elements(p->'deadlines') where not exists(select 1 from jsonb_array_elements(o.before_planner->'deadlines') old where old->>'id'=value->>'id')
   ) removed on conflict do nothing;
  a:=o.before_academic||jsonb_build_object('revision',(a->>'revision')::bigint+1,'receipts',a->'receipts');
  p:=o.before_planner||jsonb_build_object('revision',(p->>'revision')::bigint+1,'receipts',p->'receipts','schemaVersion',2);
  update public.mobile_academics set document=a where owner=student;
  update public.mobile_planner set document=p where owner=student;
  update public.mobile_ai_operations set status='undone',result=result||'{"undone":true}'::jsonb where owner=student and id=o.id returning result into v;
  update public.mobile_ai_conversations set revision=revision+1,messages=(select coalesce(jsonb_agg(case when message->>'operation'=o.id::text then message||'{"undone":true}'::jsonb else message end order by ordinal),'[]'::jsonb) from jsonb_array_elements(messages) with ordinality as old(message,ordinal))||jsonb_build_array(jsonb_build_object('role','assistant','text','Changes undone.','createdAt',now(),'operation',o.id)),updated_at=now() where owner=student;
  return v;
 end if;
 raise exception 'Unsupported AI action';
end;$$;
revoke all on function public.mobile_ai_client(text,jsonb) from public,anon;
grant execute on function public.mobile_ai_client(text,jsonb) to authenticated;

-- Service-only boundary. The Edge Function verifies the access token and supplies actor.
create function public.mobile_ai_service(actor uuid,action text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.mobile_ai_conversations;o public.mobile_ai_operations;a jsonb;p jsonb;b jsonb;ch jsonb;r jsonb;usage_bucket text;n integer;msg jsonb;
begin
 if not public.mobile_google_user(actor) then raise exception 'Google sign-in required';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 insert into public.mobile_ai_conversations(owner) values(actor) on conflict do nothing;
 select * into c from public.mobile_ai_conversations where owner=actor for update;
 if action='voice-status' then
  select jsonb_build_object('status','ready','id',id,'text',transcript,'duration',duration) into r from public.mobile_ai_media where owner=actor and id=(args->>'id')::uuid and created_at>now()-interval '30 days';
  if r is not null then return r;end if;
  return jsonb_build_object('status',case when exists(select 1 from public.mobile_ai_voice_requests where owner=actor and id=(args->>'id')::uuid and created_at>now()-interval '2 minutes') then 'processing' else 'expired' end);
 end if;
 if action='media-read' then
  select jsonb_build_object('hex',encode(bytes,'hex'),'media',media,'duration',duration,'transcript',transcript,'fingerprint',(select fingerprint from public.mobile_ai_voice_requests q where q.owner=actor and q.id=(args->>'id')::uuid)) into r from public.mobile_ai_media where owner=actor and id=(args->>'id')::uuid and created_at>now()-interval '30 days';
  return r;
 end if;
 if action='media-save' then
  if not exists(select 1 from public.mobile_ai_voice_requests where owner=actor and id=(args->>'id')::uuid and created_at>now()-interval '2 minutes') then raise exception 'Recording was cleared or expired';end if;
  if length(args->>'transcript') not between 1 and 4000 or args->>'media' not in ('audio/mp4','audio/webm','audio/wav','audio/mpeg') then raise exception 'Invalid voice message';end if;
  insert into public.mobile_ai_media(owner,id,media,bytes,duration,transcript) values(actor,(args->>'id')::uuid,args->>'media',decode(args->>'hex','hex'),(args->>'duration')::numeric,args->>'transcript') on conflict do nothing;
  return jsonb_build_object('id',args->>'id');
 end if;
 if action='voice-quota' then
  if exists(select 1 from public.mobile_ai_voice_requests where owner=actor and id=(args->>'id')::uuid) then
   if exists(select 1 from public.mobile_ai_voice_requests where owner=actor and id=(args->>'id')::uuid and fingerprint<>args->>'fingerprint') then raise exception 'Changed recording retry';end if;
   raise exception 'This recording is processing or already processed. Check its transcript before recording again.';
  end if;
  insert into public.mobile_ai_voice_requests(owner,id,fingerprint) values(actor,(args->>'id')::uuid,args->>'fingerprint');
  perform public.mobile_ai_charge(coalesce((args->>'projectLimit')::integer,10000));
  usage_bucket:=to_char(now(),'YYYY-MM-DD')||':voice';
  insert into public.mobile_ai_usage(owner,bucket,calls) values(actor,usage_bucket,60) on conflict(owner,bucket) do update set calls=public.mobile_ai_usage.calls+60 returning calls into n;
  if n>900 then raise exception 'Daily voice allowance reached';end if;return '{}'::jsonb;
 end if;
 select * into o from public.mobile_ai_operations where owner=actor and id=(args->>'id')::uuid for update;
 if action='begin' then
  if o.id is not null then
   if o.fingerprint<>args->>'fingerprint' then raise exception 'Changed retry';end if;
   return jsonb_build_object('status',o.status,'result',o.result);
  end if;
  if c.revision<>(args->>'revision')::bigint then raise exception 'Conversation changed. Reload it first.';end if;
  if exists(select 1 from public.mobile_ai_operations where owner=actor and status='working' and created_at>now()-interval '2 minutes') then raise exception 'Another instruction is processing';end if;
  if jsonb_array_length(c.messages)>=60 or length(c.messages::text)>24000 then raise exception 'Start a new conversation before continuing';end if;
  perform public.mobile_ai_charge(coalesce((args->>'projectLimit')::integer,10000));
  foreach usage_bucket in array array[to_char(now(),'YYYY-MM-DD'),to_char(now(),'YYYY-MM-DD HH24:MI')] loop
   insert into public.mobile_ai_usage(owner,bucket,calls) values(actor,usage_bucket,1) on conflict(owner,bucket) do update set calls=public.mobile_ai_usage.calls+1 returning calls into n;
   if n>(case when length(usage_bucket)=10 then 100 else 10 end) then raise exception 'AI allowance reached. Try later.';end if;
  end loop;
  insert into public.mobile_ai_operations(owner,id,fingerprint,status) values(actor,(args->>'id')::uuid,args->>'fingerprint','working');
  msg:=jsonb_build_object('role','user','text',args->>'text','createdAt',now(),'source',coalesce(args->>'source','typed'),'mediaId',args->>'mediaId','duration',(select duration from public.mobile_ai_media where owner=actor and id=nullif(args->>'mediaId','')::uuid),'id',args->>'id');
  update public.mobile_ai_conversations set messages=messages||jsonb_build_array(msg),revision=revision+1,updated_at=now() where owner=actor;
  select document into a from public.mobile_academics where owner=actor;
  select document into p from public.mobile_planner where owner=actor;
  return jsonb_build_object('status','started','messages',c.messages||jsonb_build_array(msg),'pending',c.pending,'revision',c.revision+1,'academics',coalesce(a,jsonb_build_object('owner',actor,'revision',0,'courses','[]'::jsonb,'periods','[]'::jsonb,'receipts','{}'::jsonb)),'planner',coalesce(p,jsonb_build_object('owner',actor,'revision',0,'series','[]'::jsonb,'deadlines','[]'::jsonb,'receipts','{}'::jsonb)),'timezone',(select study_timezone from public.student_profiles where id=actor),'now',extract(epoch from now())*1000);
 end if;
 if o.status<>'working' or o.id is null then return jsonb_build_object('status',o.status,'result',o.result);end if;
 if o.created_at<now()-interval '2 minutes' then raise exception 'Request expired';end if;
 if action='finish' then
  r:=args->'result';
  if r->>'kind'='saved' then
   insert into public.mobile_academics(owner,document) values(actor,jsonb_build_object('owner',actor,'revision',0,'courses','[]'::jsonb,'periods','[]'::jsonb,'receipts','{}'::jsonb)) on conflict do nothing;
   insert into public.mobile_planner(owner,document) values(actor,jsonb_build_object('owner',actor,'revision',0,'series','[]'::jsonb,'deadlines','[]'::jsonb,'receipts','{}'::jsonb)) on conflict do nothing;
   select document into a from public.mobile_academics where owner=actor;
   select document into p from public.mobile_planner where owner=actor;
   if coalesce((a->>'revision')::bigint,0)<>(args->>'academicRevision')::bigint or coalesce((p->>'revision')::bigint,0)<>(args->>'plannerRevision')::bigint then raise exception 'Your planner changed. Please send a fresh instruction.' using errcode='40001';end if;
   a:=coalesce(a,jsonb_build_object('owner',actor,'revision',0,'courses','[]'::jsonb,'periods','[]'::jsonb,'receipts','{}'::jsonb));
   p:=coalesce(p,jsonb_build_object('owner',actor,'revision',0,'series','[]'::jsonb,'deadlines','[]'::jsonb,'receipts','{}'::jsonb));
   if jsonb_array_length(args->'changes') not between 1 and 20 then raise exception 'Invalid group';end if;
   update public.mobile_ai_operations set before_academic=a,before_planner=p,dependencies=jsonb_build_object('grading',(select document from public.mobile_grading where owner=actor),'study',(select document from public.mobile_study where owner=actor)) where owner=actor and id=o.id;
   for ch in select value from jsonb_array_elements(args->'changes') loop
    if ch->>'domain'='academic' then
     if ch->'change'->>'kind' not in ('period','course') then raise exception 'Unsupported action';end if;
     b:=public.mutate_mobile_academics(ch->'change');
    elsif ch->>'domain'='planner' then
     if ch->'change'->>'kind' not in ('class','occurrence','deadline','complete') or coalesce((ch->'change'->'draft'->>'cancelled')::boolean,false) then raise exception 'Unsupported action';end if;
     b:=public.mobile_planner_v2_internal(ch->'change');
    else raise exception 'Unsupported domain';end if;
   end loop;
   update public.mobile_ai_operations set after_academic=(select document from public.mobile_academics where owner=actor),after_planner=(select document from public.mobile_planner where owner=actor) where owner=actor and id=o.id;
  end if;
  r:=r||jsonb_build_object('operation',o.id,'createdAt',now(),'undoUntil',case when r->>'kind'='saved' then now()+interval '10 minutes' else null end);
  update public.mobile_ai_operations set status=case when r->>'kind'='saved' then 'committed' else 'finished' end,result=r,completed_at=now() where owner=actor and id=o.id;
  update public.mobile_ai_conversations set messages=messages||jsonb_build_array(r||jsonb_build_object('role','assistant')),pending=args->'pending',revision=revision+1,updated_at=now() where owner=actor;
  return r;
 end if;
 raise exception 'Invalid service action';
end;$$;
revoke all on function public.mobile_ai_service(uuid,text,jsonb),public.mobile_ai_cleanup() from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant execute on function public.mobile_ai_service(uuid,text,jsonb),public.mobile_ai_cleanup() to service_role;
end if;end;$$;
create function public.mobile_ai_period_tombstones() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from jsonb_array_elements(new.document->'periods') p join public.mobile_deleted_targets d on d.owner=new.owner and d.target=p->>'id') then raise exception 'Deleted period cannot be recreated';end if;
 return new;
end;$$;
revoke all on function public.mobile_ai_period_tombstones() from public,anon,authenticated;
create trigger mobile_ai_period_tombstones before insert or update on public.mobile_academics for each row execute function public.mobile_ai_period_tombstones();
create index mobile_ai_media_created on public.mobile_ai_media(created_at);
create index mobile_ai_operations_completed on public.mobile_ai_operations(completed_at) where before_academic is not null;
commit;
