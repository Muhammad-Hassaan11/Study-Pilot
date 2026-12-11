-- Spec 027 Task 1: optional profile details (degree, semester, bio).
-- Backwards compatible: the new RPC argument has a default, and an omitted field keeps its stored value.
begin;
alter table public.student_profiles
  add column if not exists degree text check (degree is null or char_length(degree) <= 80),
  add column if not exists semester smallint check (semester is null or semester between 1 and 12),
  add column if not exists bio text check (bio is null or char_length(bio) <= 80);

-- Restricted (invoker) implementation: RLS still applies. profile_details is a jsonb object;
-- only the keys present in it are changed (null or blank clears a field). Null or absent leaves all three untouched.
create function public.restricted_save_student_profile(
  expected_revision bigint,
  profile_name text,
  profile_university text,
  profile_timezone text,
  profile_appearance text,
  profile_details jsonb default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  result public.student_profiles;
  new_degree text; new_bio text; new_semester smallint;
  set_degree boolean := false; set_bio boolean := false; set_semester boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if length(trim(profile_name)) > 80 or length(trim(profile_university)) > 160 then
    raise exception 'Profile text exceeds the supported length' using errcode='22023';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = profile_timezone) then
    raise exception 'Invalid timezone' using errcode='22023';
  end if;
  if profile_details = 'null'::jsonb then profile_details := null; end if;
  if profile_details is not null then
    if jsonb_typeof(profile_details) is distinct from 'object' then
      raise exception 'Invalid profile details' using errcode='22023';
    end if;
    if profile_details ? 'degree' then
      set_degree := true;
      if jsonb_typeof(profile_details->'degree') not in ('string','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      new_degree := nullif(trim(profile_details->>'degree'), '');
      if length(new_degree) > 80 then raise exception 'Profile text exceeds the supported length' using errcode='22023'; end if;
    end if;
    if profile_details ? 'bio' then
      set_bio := true;
      if jsonb_typeof(profile_details->'bio') not in ('string','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      new_bio := nullif(trim(profile_details->>'bio'), '');
      if length(new_bio) > 80 then raise exception 'Profile text exceeds the supported length' using errcode='22023'; end if;
    end if;
    if profile_details ? 'semester' then
      set_semester := true;
      if jsonb_typeof(profile_details->'semester') not in ('number','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      if jsonb_typeof(profile_details->'semester') = 'number' then
        if (profile_details->>'semester')::numeric <> trunc((profile_details->>'semester')::numeric)
           or (profile_details->>'semester')::numeric not between 1 and 12 then
          raise exception 'Semester must be 1-12' using errcode='22023';
        end if;
        new_semester := (profile_details->>'semester')::numeric::smallint;
      end if;
    end if;
  end if;
  update public.student_profiles set display_name=trim(profile_name), university=trim(profile_university),
    study_timezone=profile_timezone, appearance=profile_appearance,
    degree = case when set_degree then new_degree else degree end,
    bio = case when set_bio then new_bio else bio end,
    semester = case when set_semester then new_semester else semester end,
    revision=revision+1, updated_at=now()
    where id=auth.uid() and revision=expected_revision returning * into result;
  if not found then raise exception 'Profile changed; reload and review your draft' using errcode='40001'; end if;
  return to_jsonb(result);
end;
$$;
revoke all on function public.restricted_save_student_profile(bigint,text,text,text,text,jsonb) from public,anon,authenticated;

-- Replace the 5-argument wrapper and implementation so 5-argument calls resolve to the new function via the default.
drop function public.save_student_profile(bigint,text,text,text,text);
drop function public.restricted_save_student_profile(bigint,text,text,text,text);

-- Same wrapper as 202610110004_mobile_access.sql: Google-only, serialised per account.
create function public.save_student_profile(
  expected_revision bigint,
  profile_name text,
  profile_university text,
  profile_timezone text,
  profile_appearance text,
  profile_details jsonb default null
) returns jsonb
language plpgsql security definer set search_path=''
as $body$ begin perform public.mobile_require_google(); perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0)); return public.restricted_save_student_profile($1,$2,$3,$4,$5,$6);end;$body$;
revoke all on function public.save_student_profile(bigint,text,text,text,text,jsonb) from public,anon;
grant execute on function public.save_student_profile(bigint,text,text,text,text,jsonb) to authenticated;

create or replace function public.mobile_offline_sync(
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
      change->>'profile_university', change->>'profile_timezone', change->>'profile_appearance', change->'profile_details');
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
