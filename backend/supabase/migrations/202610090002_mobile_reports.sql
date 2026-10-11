begin;
create table public.mobile_operator_config (
 singleton boolean primary key default true check(singleton), operator_name text not null,
 appeals_email text not null, intake_enabled boolean not null default false,
 check(length(btrim(operator_name))>2),check(appeals_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);
create table public.mobile_room_reports (
 id uuid primary key, room_id uuid not null references public.mobile_rooms(id),
 reporter uuid not null references auth.users(id), target_kind text not null check(target_kind in ('message','resource')),
 target uuid not null, reason text not null check(reason in ('Harassment','Spam','Threat','Self-harm','Illegal content','Other')),
 detail text not null check(length(btrim(detail)) between 1 and 4000), snapshot jsonb not null,
 at timestamptz not null default clock_timestamp(), status text not null default 'pending' check(status in ('pending','dismissed','removed')),
 decision_at timestamptz, unique(reporter,target_kind,target)
);
alter table public.mobile_operator_config enable row level security;
alter table public.mobile_room_reports enable row level security;
revoke all on public.mobile_operator_config,public.mobile_room_reports from public,anon,authenticated;
-- These private operations are exposed to a separately authenticated operator using service_role only.
create function public.mobile_report_decision(report_id uuid,decision text) returns void
language plpgsql security definer set search_path='' as $$
declare report public.mobile_room_reports;
begin
 if decision not in ('dismiss','remove','warn','block') then raise exception 'Invalid decision'; end if;
 select * into report from public.mobile_room_reports where id=report_id for update;
 if not found then raise exception 'Report unavailable'; end if;
 -- Warnings/account blocks are operational actions and cannot silently resolve a content report.
 if decision in ('warn','block') then raise exception 'Apply account action through Auth operations; content decision remains pending.'; end if;
 update public.mobile_room_reports set status=case when decision='dismiss' then 'dismissed' else 'removed' end,decision_at=clock_timestamp()
 where target_kind=report.target_kind and target=report.target;
 if report.target_kind='message' then
   update public.mobile_room_messages set hidden=decision='remove' where id=report.target;
   update public.mobile_room_resources set hidden=decision='remove' where source=report.target;
 else update public.mobile_room_resources set hidden=decision='remove' where id=report.target; end if;
end; $$;
revoke all on function public.mobile_report_decision(uuid,text) from public,anon,authenticated;
-- Deployments grant service_role explicitly; it is absent in the isolated test harness.
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant select,insert,update on public.mobile_operator_config to service_role;
 grant select on public.mobile_room_reports to service_role;
 grant execute on function public.mobile_report_decision(uuid,text) to service_role;
end if; end $$;
alter function public.mobile_collaboration_api(text,jsonb) rename to mobile_collaboration_core;
revoke all on function public.mobile_collaboration_core(text,jsonb) from public,anon,authenticated;
create function public.mobile_collaboration_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare actor uuid:=auth.uid(); rid uuid; target_id uuid; kind text; snapshot jsonb; report public.mobile_room_reports; config public.mobile_operator_config;
begin
 if action not in ('capabilities','report') then return public.mobile_collaboration_core(action,args); end if;
 rid:=(args->>'room')::uuid;
 perform 1 from public.mobile_room_members where room_id=rid and user_id=actor for share;
 if actor is null or not found then raise exception 'Room unavailable or membership ended.' using errcode='42501'; end if;
 select * into config from public.mobile_operator_config where singleton and intake_enabled;
 if action='capabilities' then return jsonb_build_object('files',true,'reports',config.singleton is not null,'operator',config.operator_name,'appeals',config.appeals_email); end if;
 if config.singleton is null then raise exception 'Reporting intake is not configured. No report was submitted.' using errcode='22023'; end if;
 target_id:=(args->>'target')::uuid;kind:=args->>'kind';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_id::text,2));
 if kind='message' then select to_jsonb(m) into snapshot from public.mobile_room_messages m where id=target_id and room_id=rid;
 elsif kind='resource' then select to_jsonb(r) into snapshot from public.mobile_room_resources r where id=target_id and room_id=rid and deleted_at is null; end if;
 if snapshot is null then raise exception 'Report target unavailable.' using errcode='P0002'; end if;
 insert into public.mobile_room_reports(id,room_id,reporter,target_kind,target,reason,detail,snapshot)
 values((args->>'id')::uuid,rid,actor,kind,target_id,args->>'reason',btrim(args->>'detail'),snapshot)
 on conflict(reporter,target_kind,target) do nothing;
 select * into report from public.mobile_room_reports where reporter=actor and target_kind=kind and target=target_id;
 if report.reason in ('Threat','Self-harm','Illegal content') or (select count(distinct reporter) from public.mobile_room_reports where target_kind=kind and target=target_id and status='pending')>=3 then
   if kind='message' then
     update public.mobile_room_messages set hidden=true where id=target_id;
     update public.mobile_room_resources set hidden=true where source=target_id;
   else update public.mobile_room_resources set hidden=true where id=target_id;end if;
 end if;
 return jsonb_build_object('receipt',report.id,'at',report.at,'status',report.status);
end; $$;
revoke all on function public.mobile_collaboration_api(text,jsonb) from public,anon;
grant execute on function public.mobile_collaboration_api(text,jsonb) to authenticated;
-- Keep immutable audit records, but redact targets hidden by moderation on student reads.
alter function public.mobile_rooms_api(text,jsonb) rename to mobile_rooms_core;
revoke all on function public.mobile_rooms_core(text,jsonb) from public,anon,authenticated;
create function public.mobile_rooms_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=public.mobile_rooms_core(action,args);
 if action='activity' then
   select coalesce(jsonb_agg(case when item->>'title' in
     (select r.title from public.mobile_room_resources r where r.room_id=(args->>'room')::uuid and r.hidden
      union select left(m.body,160) from public.mobile_room_messages m where m.room_id=(args->>'room')::uuid and m.hidden)
      then item||jsonb_build_object('title','Unavailable content') else item end),'[]') into result
   from jsonb_array_elements(result) item;
 end if;
 return result;
end; $$;
revoke all on function public.mobile_rooms_api(text,jsonb) from public,anon;
grant execute on function public.mobile_rooms_api(text,jsonb) to authenticated;
commit;
