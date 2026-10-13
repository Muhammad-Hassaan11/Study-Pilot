-- Private collaboration. All reads and writes recheck membership; no direct client grants.
begin;
create table public.mobile_room_messages (
 id uuid primary key, room_id uuid not null references public.mobile_rooms(id),
 author uuid not null references auth.users(id), body text not null check(length(btrim(body)) between 1 and 4000),
 task_id uuid references public.mobile_room_tasks(id), resource_id uuid,
 at timestamptz not null default clock_timestamp(), hidden boolean not null default false
);
create index mobile_messages_history on public.mobile_room_messages(room_id,at desc,id desc);
create table public.mobile_room_resources (
 id uuid primary key, room_id uuid not null references public.mobile_rooms(id),
 kind text not null check(kind in ('note','link')), title text not null check(length(btrim(title)) between 1 and 160),
 body text not null check(length(body)<=10000), url text not null default '',
 author uuid not null references auth.users(id), at timestamptz not null default clock_timestamp(),
 editor uuid not null references auth.users(id), edited_at timestamptz not null default clock_timestamp(),
 revision integer not null default 1, source uuid references public.mobile_room_messages(id),
 pinned_by uuid references auth.users(id), pinned_at timestamptz, deleted_at timestamptz, hidden boolean not null default false,
 check(kind<>'link' or url ~ '^https?://[^[:space:]/:?#@]+(:[0-9]+)?([/?#][^[:space:]]*)?$')
);
create unique index mobile_resource_pin on public.mobile_room_resources(room_id,source) where source is not null and deleted_at is null;
alter table public.mobile_room_messages add foreign key(resource_id) references public.mobile_room_resources(id);
create table public.mobile_room_reminders (
 id uuid primary key, room_id uuid not null references public.mobile_rooms(id),
 kind text not null check(kind in ('Task','Practice session','Meeting','Submission')),
 title text not null check(length(btrim(title)) between 1 and 160), due timestamptz not null, timezone text not null,
 task_id uuid references public.mobile_room_tasks(id), notes text not null default '' check(length(notes)<=4000),
 location text not null default '' check(length(location)<=300), url text not null default '',
 revision integer not null default 1, cancelled boolean not null default false,
 author uuid not null references auth.users(id), editor uuid not null references auth.users(id),
 at timestamptz not null default clock_timestamp(), edited_at timestamptz not null default clock_timestamp(),
 check(url='' or url ~ '^https?://[^[:space:]/:?#@]+(:[0-9]+)?([/?#][^[:space:]]*)?$')
);
create index mobile_reminders_due on public.mobile_room_reminders(room_id,due);
create table public.mobile_collaboration_operations (
 actor uuid not null references auth.users(id), operation uuid not null, room_id uuid not null references public.mobile_rooms(id),
 payload jsonb not null, result jsonb not null, primary key(actor,operation)
);
create table public.mobile_room_alerts (
 recipient uuid not null references auth.users(id), event uuid not null references public.mobile_room_reminders(id),
 revision integer not null, read_at timestamptz, at timestamptz not null default clock_timestamp(),
 primary key(recipient,event,revision)
);
alter table public.mobile_room_messages enable row level security;
alter table public.mobile_room_resources enable row level security;
alter table public.mobile_room_reminders enable row level security;
alter table public.mobile_collaboration_operations enable row level security;
alter table public.mobile_room_alerts enable row level security;
revoke all on public.mobile_room_messages,public.mobile_room_resources,public.mobile_room_reminders,public.mobile_collaboration_operations,public.mobile_room_alerts from public,anon,authenticated;

create function public.mobile_collaboration_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare actor uuid:=auth.uid(); rid uuid; ident uuid; op uuid; payload jsonb; result jsonb;
 old public.mobile_collaboration_operations; resource public.mobile_room_resources; reminder public.mobile_room_reminders;
 message public.mobile_room_messages; task_ref uuid; resource_ref uuid; zone text; due_at timestamptz;
begin
 if actor is null then raise exception 'Sign in to continue.' using errcode='28000'; end if;
 if action in ('alerts','read-alert') then
   if action='read-alert' then
     update public.mobile_room_alerts a set read_at=coalesce(read_at,clock_timestamp())
     from public.mobile_room_reminders r, public.mobile_room_members m
     where a.recipient=actor and a.event=(args->>'id')::uuid and a.revision=(args->>'revision')::integer
       and r.id=a.event and r.revision=a.revision and not r.cancelled and m.room_id=r.room_id and m.user_id=actor;
   end if;
   -- Generate only current revision alerts for current members. No private OS scheduling.
   insert into public.mobile_room_alerts(recipient,event,revision)
     select actor,r.id,r.revision from public.mobile_room_reminders r
     join public.mobile_room_members m on m.room_id=r.room_id and m.user_id=actor
     where not r.cancelled and r.due<=clock_timestamp() and r.due>clock_timestamp()-interval '7 days'
       and (r.task_id is null or exists(select 1 from public.mobile_room_tasks t where t.id=r.task_id and t.deleted_at is null and t.status<>'Done'))
     on conflict do nothing;
   select coalesce(jsonb_agg(to_jsonb(v) order by v.due desc,v.id),'[]') into result from
     (select r.id,r.room_id,r.title,r.due,r.timezone,r.revision,a.read_at from public.mobile_room_alerts a
      join public.mobile_room_reminders r on r.id=a.event and r.revision=a.revision and not r.cancelled
      join public.mobile_room_members m on m.room_id=r.room_id and m.user_id=actor
      where a.recipient=actor and (r.task_id is null or exists(select 1 from public.mobile_room_tasks t where t.id=r.task_id and t.deleted_at is null and t.status<>'Done'))
      order by r.due desc,r.id limit 200) v;
   return result;
 end if;
 rid:=(args->>'room')::uuid;
 -- Same room lock as board mutations; pin races and reminder conflicts serialize.
 perform 1 from public.mobile_rooms where id=rid for update;
 if not found or not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=actor) then
   raise exception 'Room unavailable or membership ended.' using errcode='42501'; end if;
 perform 1 from public.mobile_room_members where room_id=rid and user_id=actor for share;
 if action='message-states' then
   if jsonb_array_length(coalesce(args->'ids','[]'))>3000 then raise exception 'History window too large.' using errcode='22023'; end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'room_id',m.room_id,'author',m.author,'at',m.at,
     'body',case when m.hidden then 'Message unavailable.' else m.body end,
     'task_id',case when m.hidden then null else m.task_id end,'resource_id',case when m.hidden then null else m.resource_id end)),'[]') into result
   from public.mobile_room_messages m where m.room_id=rid and m.id in (select value::uuid from jsonb_array_elements_text(coalesce(args->'ids','[]')));
   return result;
 elsif action='messages' then
   select coalesce(jsonb_agg(to_jsonb(v) order by v.at desc,v.id desc),'[]') into result from
    (select m.id,m.room_id,m.author,m.at,case when m.hidden then 'Message unavailable.' else m.body end body,
     case when m.hidden then null else m.task_id end task_id,case when m.hidden then null else m.resource_id end resource_id
     from public.mobile_room_messages m where m.room_id=rid
     and (args->>'beforeAt' is null or (m.at,m.id)<((args->>'beforeAt')::timestamptz,(args->>'beforeId')::uuid))
     order by m.at desc,m.id desc limit 50) v;
   return result;
 elsif action='resources' then
   select coalesce(jsonb_agg(to_jsonb(v) order by v.at desc,v.id desc),'[]') into result
   from (select r.* from public.mobile_room_resources r where r.room_id=rid and r.deleted_at is null and not r.hidden
     and (args->>'beforeAt' is null or (r.at,r.id)<((args->>'beforeAt')::timestamptz,(args->>'beforeId')::uuid))
     order by r.at desc,r.id desc limit 50) v;
   return result;
 elsif action='reminders' then
   select coalesce(jsonb_agg(to_jsonb(r) order by r.due,r.id),'[]') into result from public.mobile_room_reminders r where r.room_id=rid;
   return result;
 elsif action='capabilities' then
   return jsonb_build_object('files',false,'reports',false,'reason','Private file validation and operator intake are not configured.');
 end if;
 if action not in ('send','resource','remove-resource','pin','reminder') then
   raise exception 'This capability is not configured.' using errcode='22023'; end if;
 if not exists(select 1 from public.student_profiles where id=actor and length(btrim(display_name))>0) then
   raise exception 'Add your name to your profile before participating.' using errcode='22023'; end if;
 op:=(args->>'operation')::uuid;
 if op is null then raise exception 'Operation identity required.' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||op::text,1));
 payload:=jsonb_build_object('action',action,'args',args);
 select * into old from public.mobile_collaboration_operations o where o.actor=actor and o.operation=op;
 if found then
   if old.payload<>payload then raise exception 'Retry changed. Start a new operation.' using errcode='22023'; end if;
   if action='send' and exists(select 1 from public.mobile_room_messages where id=(old.result->>'id')::uuid and hidden) then raise exception 'Message unavailable.' using errcode='P0002'; end if;
   if action in ('pin','resource') and exists(select 1 from public.mobile_room_resources where id=(old.result->>'id')::uuid and (hidden or deleted_at is not null)) then raise exception 'Resource unavailable.' using errcode='P0002'; end if;
   return old.result;
 end if;
 ident:=(args->>'id')::uuid;
 task_ref:=nullif(args->>'task_id','')::uuid; resource_ref:=nullif(args->>'resource_id','')::uuid;
 if task_ref is not null and not exists(select 1 from public.mobile_room_tasks where id=task_ref and room_id=rid and deleted_at is null) then
   raise exception 'Reference unavailable.' using errcode='22023'; end if;
 if resource_ref is not null and not exists(select 1 from public.mobile_room_resources where id=resource_ref and room_id=rid and deleted_at is null and not hidden) then
   raise exception 'Reference unavailable.' using errcode='22023'; end if;
 if action='send' then
   insert into public.mobile_room_messages(id,room_id,author,body,task_id,resource_id)
   values(ident,rid,actor,btrim(args->>'body'),task_ref,resource_ref) returning to_jsonb(mobile_room_messages.*) into result;
 elsif action='pin' then
   select * into message from public.mobile_room_messages where id=ident and room_id=rid and not hidden;
   if not found then raise exception 'Message unavailable.' using errcode='P0002'; end if;
   if message.resource_id is not null then
     select to_jsonb(r) into result from public.mobile_room_resources r where r.id=message.resource_id and r.room_id=rid and r.deleted_at is null and not r.hidden;
     if result is null then raise exception 'Resource unavailable.' using errcode='P0002'; end if;
   else
     select to_jsonb(r) into result from public.mobile_room_resources r where r.room_id=rid and r.source=ident and r.deleted_at is null;
     if result is null then
       insert into public.mobile_room_resources(id,room_id,kind,title,body,author,at,editor,source,pinned_by,pinned_at)
       values(gen_random_uuid(),rid,'note',left(message.body,160),message.body,message.author,message.at,actor,ident,actor,clock_timestamp())
       returning to_jsonb(mobile_room_resources.*) into result;
       insert into public.mobile_room_activity(room_id,actor,action,title) values(rid,actor,'Pinned message',left(message.body,160));
     end if;
   end if;
 elsif action in ('resource','remove-resource') then
   select * into resource from public.mobile_room_resources where id=ident;
   if found then
     if resource.room_id<>rid or resource.deleted_at is not null or resource.hidden then raise exception 'Resource unavailable.' using errcode='P0002'; end if;
     if resource.revision is distinct from (args->>'revision')::integer then raise exception 'Resource changed. Review saved values.' using errcode='40001'; end if;
   elsif action='remove-resource' or (args->>'revision')::integer is distinct from 0 then raise exception 'Resource unavailable.' using errcode='P0002'; end if;
   if action='remove-resource' then
     update public.mobile_room_resources set deleted_at=clock_timestamp(),revision=revision+1 where id=ident returning to_jsonb(mobile_room_resources.*) into result;
   else
     if args->>'kind' not in ('note','link') or resource.kind='file' then raise exception 'Files require validated file transfer.' using errcode='22023'; end if;
     insert into public.mobile_room_resources(id,room_id,kind,title,body,url,author,editor)
     values(ident,rid,args->>'kind',btrim(args->>'title'),coalesce(args->>'body',''),coalesce(args->>'url',''),actor,actor)
     on conflict(id) do update set kind=excluded.kind,title=excluded.title,body=excluded.body,url=excluded.url,
       editor=actor,edited_at=clock_timestamp(),revision=mobile_room_resources.revision+1
     returning to_jsonb(mobile_room_resources.*) into result;
   end if;
   insert into public.mobile_room_activity(room_id,actor,action,title) values(rid,actor,
     case when action='remove-resource' then 'Removed Library entry' when resource.id is null then 'Added Library entry' else 'Updated Library entry' end,result->>'title');
 elsif action='reminder' then
   select * into reminder from public.mobile_room_reminders where id=ident;
   if found then
     if reminder.room_id<>rid then raise exception 'Reminder unavailable.' using errcode='P0002'; end if;
     if reminder.revision is distinct from (args->>'revision')::integer then raise exception 'Reminder changed. Review saved values.' using errcode='40001'; end if;
   elsif (args->>'revision')::integer is distinct from 0 then raise exception 'Reminder unavailable.' using errcode='P0002'; end if;
   zone:=args->>'timezone'; due_at:=(args->>'due')::timestamptz;
   if due_at is null or not isfinite(due_at) or not exists(select 1 from pg_catalog.pg_timezone_names where name=zone) then
     raise exception 'Valid time and timezone required.' using errcode='22023'; end if;
   insert into public.mobile_room_reminders(id,room_id,kind,title,due,timezone,task_id,notes,location,url,cancelled,author,editor)
   values(ident,rid,args->>'kind',btrim(args->>'title'),due_at,zone,task_ref,coalesce(args->>'notes',''),coalesce(args->>'location',''),coalesce(args->>'url',''),coalesce((args->>'cancelled')::boolean,false),actor,actor)
   on conflict(id) do update set kind=excluded.kind,title=excluded.title,due=excluded.due,timezone=excluded.timezone,
     task_id=excluded.task_id,notes=excluded.notes,location=excluded.location,url=excluded.url,cancelled=excluded.cancelled,
     editor=actor,edited_at=clock_timestamp(),revision=mobile_room_reminders.revision+1
   returning to_jsonb(mobile_room_reminders.*) into result;
   insert into public.mobile_room_activity(room_id,actor,action,title) values(rid,actor,
     case when (result->>'cancelled')::boolean then 'Cancelled reminder' when reminder.id is null then 'Created reminder' else 'Rescheduled or updated reminder' end,result->>'title');
 end if;
 insert into public.mobile_collaboration_operations values(actor,op,rid,payload,result);
 return result;
end; $$;
revoke all on function public.mobile_collaboration_api(text,jsonb) from public,anon;
grant execute on function public.mobile_collaboration_api(text,jsonb) to authenticated;
commit;
