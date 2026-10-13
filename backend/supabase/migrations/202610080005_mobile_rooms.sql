-- Phase 6: shared rooms use server-authorized RPCs, never client-owned JSON storage.
begin;
create table public.mobile_rooms (
  id uuid primary key,
  name text not null check (length(btrim(name)) between 1 and 100),
  subject text not null check (length(btrim(subject)) between 1 and 160),
  due timestamptz not null,
  timezone text not null,
  invite text not null unique default (replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','')),
  invite_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.mobile_room_members (
  room_id uuid not null references public.mobile_rooms(id),
  user_id uuid not null references auth.users(id),
  primary key (room_id,user_id)
);
create index mobile_room_members_user on public.mobile_room_members(user_id);
create table public.mobile_room_tasks (
  id uuid primary key,
  room_id uuid not null references public.mobile_rooms(id),
  title text not null check (length(btrim(title)) between 1 and 160),
  due timestamptz not null,
  timezone text not null,
  owner uuid references auth.users(id),
  status text not null check (status in ('To do','Doing','Done')),
  revision integer not null default 1,
  completed_at timestamptz,
  completed_by uuid references auth.users(id),
  credited_owner uuid references auth.users(id),
  deleted_at timestamptz,
  check ((status = 'Done' and completed_at is not null and completed_by is not null) or
         (status <> 'Done' and completed_at is null and completed_by is null and credited_owner is null))
);
create index mobile_room_tasks_room on public.mobile_room_tasks(room_id);
create table public.mobile_room_activity (
  id uuid primary key default gen_random_uuid(), room_id uuid not null references public.mobile_rooms(id),
  actor uuid not null references auth.users(id), action text not null, title text not null,
  at timestamptz not null default clock_timestamp(), task_snapshot jsonb
);
create index mobile_room_activity_room on public.mobile_room_activity(room_id,at desc);
create table public.mobile_room_operations (
  actor uuid not null references auth.users(id), operation uuid not null,
  room_id uuid not null references public.mobile_rooms(id), payload jsonb not null,
  primary key(actor,operation)
);
alter table public.mobile_rooms enable row level security;
alter table public.mobile_room_members enable row level security;
alter table public.mobile_room_tasks enable row level security;
alter table public.mobile_room_activity enable row level security;
alter table public.mobile_room_operations enable row level security;
revoke all on public.mobile_rooms,public.mobile_room_members,public.mobile_room_tasks,public.mobile_room_activity,public.mobile_room_operations from public,anon,authenticated;

-- Internal helper is not callable by clients. Membership is checked again on every snapshot.
create function public.mobile_room_snapshot(room_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.mobile_room_members m where m.room_id=$1 and m.user_id=auth.uid()) then
    raise exception 'Room unavailable or membership ended.' using errcode='42501';
  end if;
  select jsonb_build_object('id',r.id,'name',r.name,'subject',r.subject,'due',extract(epoch from r.due)*1000,'timezone',r.timezone,
    'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'name',p.display_name) order by m.user_id)
      from public.mobile_room_members m join public.student_profiles p on p.id=m.user_id where m.room_id=r.id),'[]'::jsonb),
    'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'due',extract(epoch from t.due)*1000,
      'timezone',t.timezone,'owner',t.owner,'status',t.status,'revision',t.revision,'completedAt',extract(epoch from t.completed_at)*1000,
      'completedBy',t.completed_by,'creditedOwner',t.credited_owner,'deletedAt',extract(epoch from t.deleted_at)*1000) order by t.id)
      from public.mobile_room_tasks t where t.room_id=r.id and t.deleted_at is null),'[]'::jsonb)) into result
  from public.mobile_rooms r where r.id=$1;
  return result;
end; $$;
revoke all on function public.mobile_room_snapshot(uuid) from public,anon,authenticated;

create function public.mobile_rooms_api(action text, args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare
  actor uuid := auth.uid(); rid uuid; tid uuid; op uuid; owner_id uuid;
  room public.mobile_rooms; task public.mobile_room_tasks; previous public.mobile_room_operations;
  result jsonb; payload jsonb; title text; next_status text; zone text; due_at timestamptz; count_members integer;
begin
  if actor is null then raise exception 'Sign in to continue.' using errcode='28000'; end if;
  if action='list' then
    select coalesce(jsonb_agg(public.mobile_room_snapshot(m.room_id) order by m.room_id),'[]'::jsonb) into result
      from public.mobile_room_members m where m.user_id=actor;
    return result;
  end if;
  if action='preview' then
    select * into room from public.mobile_rooms where invite=args->>'token' and invite_active;
    if not found then raise exception 'This invite is invalid or revoked.' using errcode='22023'; end if;
    select count(*) into count_members from public.mobile_room_members where room_id=room.id;
    return jsonb_build_object('name',room.name,'subject',room.subject,'count',count_members,
      'joined',exists(select 1 from public.mobile_room_members where room_id=room.id and user_id=actor));
  end if;
  if action not in ('create','join','read','invite','activity','task') then
    raise exception 'Unsupported room action.' using errcode='22023';
  end if;
  if action in ('create','join','task') then
    if not exists(select 1 from public.student_profiles where id=actor and length(btrim(display_name))>0) then
      raise exception 'Add your name to your profile before participating.' using errcode='22023';
    end if;
    op := (args->>'operation')::uuid;
    if op is null then raise exception 'Operation identity required.' using errcode='22023'; end if;
    -- Serializes a retry even if it attempts a different room or action.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || op::text,0));
    payload := jsonb_build_object('action',action,'args',args);
    select * into previous from public.mobile_room_operations where mobile_room_operations.actor=actor and operation=op;
    if found then
      if previous.payload <> payload then raise exception 'Retry changed. Start a new operation.' using errcode='22023'; end if;
      return public.mobile_room_snapshot(previous.room_id);
    end if;
  end if;
  if action='create' then
    rid := (args->>'id')::uuid; zone := args->>'timezone';
    if not exists(select 1 from pg_catalog.pg_timezone_names where name=zone) then raise exception 'Invalid timezone.' using errcode='22023'; end if;
    due_at := (args->>'due')::timestamptz;
    if due_at is null or not isfinite(due_at) then raise exception 'An exact deadline is required.' using errcode='22023'; end if;
    insert into public.mobile_rooms(id,name,subject,due,timezone,created_by)
      values(rid,btrim(args->>'name'),btrim(args->>'subject'),due_at,zone,actor);
    insert into public.mobile_room_members values(rid,actor);
    insert into public.mobile_room_activity(room_id,actor,action,title) values(rid,actor,'Created room',btrim(args->>'name'));
  elsif action='join' then
    -- The room row is the capacity lock. Concurrent final-slot joins cannot both pass.
    select * into room from public.mobile_rooms where invite=args->>'token' and invite_active for update;
    if not found then raise exception 'This invite is invalid or revoked.' using errcode='22023'; end if;
    rid := room.id;
    if not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=actor) then
      if (select count(*) from public.mobile_room_members where room_id=rid)>=10 then raise exception 'This room is full (10 members).' using errcode='22023'; end if;
      insert into public.mobile_room_members values(rid,actor);
      insert into public.mobile_room_activity(room_id,actor,action,title) values(rid,actor,'Joined room',room.name);
    end if;
  else
    rid := (args->>'room')::uuid;
    select * into room from public.mobile_rooms where id=rid for update;
    if not found or not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=actor) then
      raise exception 'Room unavailable or membership ended.' using errcode='42501';
    end if;
    -- Hold membership through the transaction, including writes and response construction.
    perform 1 from public.mobile_room_members where room_id=rid and user_id=actor for share;
    if action='read' then return public.mobile_room_snapshot(rid); end if;
    if action='invite' then
      if not room.invite_active then raise exception 'The invite is revoked.' using errcode='22023'; end if;
      return jsonb_build_object('token',room.invite);
    end if;
    if action='activity' then
      select coalesce(jsonb_agg(v.item order by v.at desc,v.id desc),'[]'::jsonb) into result from
        (select a.id,a.at,jsonb_build_object('id',a.id,'actor',coalesce(p.display_name,'Former member'),'action',a.action,'title',a.title,'at',extract(epoch from a.at)*1000) item
         from public.mobile_room_activity a left join public.student_profiles p on p.id=a.actor where a.room_id=rid
         and (args->>'beforeAt' is null or (a.at,a.id)<((args->>'beforeAt')::timestamptz,(args->>'beforeId')::uuid))
         order by a.at desc,a.id desc limit 50) v;
      return result;
    end if;
    tid := (args->>'id')::uuid;
    select * into task from public.mobile_room_tasks where id=tid;
    if found then
      if task.room_id<>rid or task.deleted_at is not null then raise exception 'Task is unavailable.' using errcode='P0002'; end if;
      if (args->>'revision')::integer is distinct from task.revision then raise exception 'Task changed. Review current values before saving.' using errcode='40001'; end if;
    elsif (args->>'revision')::integer is distinct from 0 then
      raise exception 'Task is unavailable; late saves cannot recreate it.' using errcode='P0002';
    end if;
    title := btrim(args->>'title'); next_status := args->>'status'; zone := args->>'timezone';
    owner_id := nullif(args->>'owner','')::uuid; due_at := (args->>'due')::timestamptz;
    if title is null or length(title) not between 1 and 160 or next_status is null or next_status not in ('To do','Doing','Done') then
      raise exception 'A title and valid status are required.' using errcode='22023'; end if;
    if due_at is null or not isfinite(due_at) or not exists(select 1 from pg_catalog.pg_timezone_names where name=zone) then
      raise exception 'Valid due time and timezone required.' using errcode='22023'; end if;
    if owner_id is not null and not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=owner_id) then
      raise exception 'Choose a current member or Unassigned.' using errcode='22023'; end if;
    if (due_at<clock_timestamp() or due_at>room.due) and (args->>'acknowledgeDue')::boolean is distinct from true then
      raise exception 'Confirm the past or post-final due time before saving.' using errcode='22023'; end if;
    insert into public.mobile_room_tasks(id,room_id,title,due,timezone,owner,status,completed_at,completed_by,credited_owner)
      values(tid,rid,title,due_at,zone,owner_id,next_status,
        case when next_status='Done' then clock_timestamp() end,case when next_status='Done' then actor end,case when next_status='Done' then owner_id end)
    on conflict(id) do update set title=excluded.title,due=excluded.due,timezone=excluded.timezone,owner=excluded.owner,status=excluded.status,
      revision=mobile_room_tasks.revision+1,
      completed_at=case when next_status<>'Done' then null when task.status='Done' then task.completed_at else excluded.completed_at end,
      completed_by=case when next_status<>'Done' then null when task.status='Done' then task.completed_by else actor end,
      credited_owner=case when next_status<>'Done' then null when task.status='Done' then task.credited_owner else owner_id end;
    insert into public.mobile_room_activity(room_id,actor,action,title,task_snapshot) values(rid,actor,
      case when task.id is null then 'Added task' when next_status='Done' and task.status<>'Done' then 'Completed task'
           when next_status<>'Done' and task.status='Done' then 'Reopened task' else 'Updated task' end,title,
           (select to_jsonb(t) from public.mobile_room_tasks t where t.id=tid));
  end if;
  insert into public.mobile_room_operations(actor,operation,room_id,payload) values(actor,op,rid,payload);
  return public.mobile_room_snapshot(rid);
end; $$;
revoke all on function public.mobile_rooms_api(text,jsonb) from public,anon;
grant execute on function public.mobile_rooms_api(text,jsonb) to authenticated;
commit;
