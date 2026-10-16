begin;

-- Retained for the lifetime of the account. No TTL: a long-offline client may
-- retry an accepted operation after losing its acknowledgement.
create table public.mobile_sync_receipts (
  owner uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  domain text not null,
  payload jsonb not null,
  result jsonb not null,
  accepted_at timestamptz not null default now(),
  primary key(owner, operation_id)
);
alter table public.mobile_sync_receipts enable row level security;
revoke all on public.mobile_sync_receipts from public, anon, authenticated;

-- Focus keeps per-session revisions. A separate monotonic document revision
-- orders snapshots without changing the existing credit/session protocol.
create function public.mobile_study_sync_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  new.document:=new.document||jsonb_build_object('syncRevision',
    case when tg_op='INSERT' then 1 else coalesce((old.document->>'syncRevision')::bigint,0)+1 end);
  return new;
end;$$;
create trigger mobile_study_sync_revision before insert or update on public.mobile_study
for each row execute function public.mobile_study_sync_revision();

-- The original RPC returned its pre-trigger local variable. Return the stored
-- snapshot so legacy clients also receive the same revision on an exact retry.
alter function public.mutate_mobile_study(jsonb) rename to mobile_study_before_sync_revision;
revoke all on function public.mobile_study_before_sync_revision(jsonb) from public,anon,authenticated;
create function public.mutate_mobile_study(change jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare document jsonb;
begin
  perform public.mobile_study_before_sync_revision(change);
  select s.document into document from public.mobile_study s where s.owner=auth.uid();
  return document;
end;$$;
revoke all on function public.mutate_mobile_study(jsonb) from public,anon;
grant execute on function public.mutate_mobile_study(jsonb) to authenticated;

create function public.mobile_offline_sync(
  protocol_version integer, domain text, operation_id uuid, change jsonb, expected_owner uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  student uuid := auth.uid();
  receipt public.mobile_sync_receipts;
  document jsonb;
  result jsonb;
  preview jsonb;
begin
  perform public.mobile_require_google();
  if protocol_version is distinct from 1 then
    raise exception 'Unsupported offline sync protocol' using errcode='0A000';
  end if;
  if student is null then raise exception 'Sign in to sync' using errcode='28000'; end if;
  if expected_owner is distinct from student then
    raise exception 'Operation owner mismatch' using errcode='28000';
  end if;
  if operation_id is null or domain is null or domain not in ('academics','planner','grading','profile','study')
     or jsonb_typeof(change) is distinct from 'object' or octet_length(change::text)>100000 then
    raise exception 'Invalid offline operation' using errcode='22023';
  end if;
  if change ? 'owner' and change->>'owner' is distinct from student::text then
    raise exception 'Operation owner mismatch' using errcode='28000';
  end if;
  if domain in ('academics','planner','grading') and change->>'operation' is distinct from operation_id::text then
    raise exception 'Operation identity mismatch' using errcode='22023';
  end if;
  if domain='study' and change->>'id' is distinct from operation_id::text then
    raise exception 'Operation identity mismatch' using errcode='22023';
  end if;
  -- Same lock as controls, AI and the existing personal mutation wrappers.
  perform pg_advisory_xact_lock(hashtextextended(student::text,0));
  select * into receipt from public.mobile_sync_receipts r
    where r.owner=student and r.operation_id=mobile_offline_sync.operation_id;
  if found then
    if receipt.domain<>domain or receipt.payload<>change then
      raise exception 'Operation ID was already used with different data' using errcode='22023';
    end if;
    return receipt.result;
  end if;
  case domain
    when 'academics' then
      if change->>'kind'='archive' then
        if jsonb_typeof(change->'archived') is distinct from 'boolean' or jsonb_typeof(change->'review') is distinct from 'object' then
          raise exception 'Review the archive or restore impact first' using errcode='22023';
        end if;
        if (change->'review'->>'academics')::bigint is distinct from coalesce((select (a.document->>'revision')::bigint from public.mobile_academics a where a.owner=student),0)
          or (change->>'revision')::bigint is distinct from (change->'review'->>'academics')::bigint
          or (change->'review'->>'planner')::bigint is distinct from coalesce((select (p.document->>'revision')::bigint from public.mobile_planner p where p.owner=student),0)
          or (change->'review'->>'grading')::bigint is distinct from coalesce((select (g.document->>'revision')::bigint from public.mobile_grading g where g.owner=student),0)
          or (change->'review'->>'study')::bigint is distinct from coalesce((select (s.document->>'syncRevision')::bigint from public.mobile_study s where s.owner=student),0) then
          raise exception 'Archive impact changed. Review and confirm again' using errcode='40001';
        end if;
        preview:=public.mobile_controls_preview(case when (change->>'archived')::boolean then 'course-archive' else 'course-restore' end,change->>'id','{}'::jsonb);
        perform public.mobile_controls_commit((preview->>'token')::uuid,operation_id,'');
        update public.mobile_academics a set document=jsonb_set(a.document,'{receipts}',coalesce(a.document->'receipts','{}'::jsonb)||jsonb_build_object(operation_id::text,change::text)) where a.owner=student returning a.document into document;
      else document:=public.mutate_mobile_academics(change);end if;
    when 'planner' then document:=public.mutate_mobile_planner_v2(change);
    when 'grading' then document:=public.mutate_mobile_grading(change);
    when 'study' then
      perform public.mutate_mobile_study(change);
      select s.document into document from public.mobile_study s where s.owner=student;
    when 'profile' then document:=public.save_student_profile(
      (change->>'expected_revision')::bigint, change->>'profile_name',
      change->>'profile_university', change->>'profile_timezone', change->>'profile_appearance');
  end case;
  result:=jsonb_build_object('protocolVersion',1,'owner',student::text,
    'operationId',operation_id::text,'domain',domain,'document',document);
  insert into public.mobile_sync_receipts(owner,operation_id,domain,payload,result)
    values(student,operation_id,domain,change,result);
  return result;
end;
$$;
revoke all on function public.mobile_offline_sync(integer,text,uuid,jsonb,uuid) from public,anon;
grant execute on function public.mobile_offline_sync(integer,text,uuid,jsonb,uuid) to authenticated;
commit;
