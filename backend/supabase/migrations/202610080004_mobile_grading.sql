-- Phase 5: owner-scoped, versioned grading. No hosted deployment is implied.
begin;
create table public.mobile_grading (
  owner uuid primary key references auth.users(id) on delete cascade,
  document jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.mobile_grading enable row level security;
revoke all on public.mobile_grading from anon, authenticated;
grant select on public.mobile_grading to authenticated;
create policy "Read own mobile grading" on public.mobile_grading for select to authenticated using ((select auth.uid())=owner);

create function public.mobile_grading_decimal(value jsonb, minimum numeric, maximum numeric, optional boolean default false) returns numeric
language plpgsql immutable set search_path='' as $$
declare v text := value #>> '{}';
begin
  if jsonb_typeof(value) is distinct from 'string' then raise exception 'Expected decimal text' using errcode='22023'; end if;
  if optional and v='' then return null; end if;
  if char_length(v)>16 or v !~ '^[0-9]+(\.[0-9]{1,2})?$' then raise exception 'Use up to two decimal places' using errcode='22023'; end if;
  if v::numeric < minimum or v::numeric > maximum then raise exception 'Decimal out of range' using errcode='22023'; end if;
  return v::numeric;
end $$;
revoke all on function public.mobile_grading_decimal(jsonb,numeric,numeric,boolean) from public,anon,authenticated;

create function public.mobile_grading_final(config jsonb) returns boolean
language sql immutable set search_path='' as $$
  select coalesce((config->>'unsupported')::boolean=false
    and jsonb_array_length(config->'assessments')>0
    and (select sum((a->>'weight')::numeric) from jsonb_array_elements(config->'assessments') a)=100
    and not exists(select 1 from jsonb_array_elements(config->'assessments') a where a->>'score'=''),false)
$$;
revoke all on function public.mobile_grading_final(jsonb) from public,anon,authenticated;

create function public.mutate_mobile_grading(change jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  student uuid:=auth.uid(); doc jsonb; academic jsonb; draft jsonb:=change->'draft';
  kind text:=change->>'kind'; target text:=change->>'id'; operation text:=change->>'operation';
  record jsonb; prior jsonb; band jsonb; row_data jsonb; course jsonb; rule jsonb;
  scale numeric; low numeric; high numeric; points numeric; last_high numeric:=0; last_points numeric:=0;
  max_marks numeric; weight numeric; score numeric; increment numeric;
  labels text[]:='{}'; ids text[]:='{}'; label text; course_id text; rule_id text; config jsonb;
begin
  if student is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if jsonb_typeof(change) is distinct from 'object' or octet_length(change::text)>150000
    or target is null or target !~ '^[0-9a-fA-F-]{36}$' or operation is null or operation !~ '^[0-9a-fA-F-]{36}$'
    or kind is null or kind not in ('rule','course','goal') or jsonb_typeof(change->'revision') is distinct from 'number'
    or (change->>'revision') !~ '^[0-9]+$' or jsonb_typeof(draft) is distinct from 'object'
    then raise exception 'Invalid grading change' using errcode='22023'; end if;
  select document into academic from public.mobile_academics where owner=student for update;
  -- Rules may be configured before the first course; create only an empty owned workspace.
  if academic is null then
    insert into public.mobile_academics(owner,document) values(student,jsonb_build_object('owner',student::text,'revision',0,'periods','[]'::jsonb,'courses','[]'::jsonb,'receipts','{}'::jsonb)) on conflict(owner) do nothing;
    select document into academic from public.mobile_academics where owner=student for update;
  end if;
  insert into public.mobile_grading(owner,document) values(student,jsonb_build_object('owner',student::text,'revision',0,'rules','[]'::jsonb,'defaultRule','','courses','{}'::jsonb,'goals','{}'::jsonb,'receipts','{}'::jsonb)) on conflict(owner) do nothing;
  select document into doc from public.mobile_grading where owner=student for update;
  if doc->'receipts' ? operation then
    if (doc->'receipts'->>operation)::jsonb<>change then raise exception 'Changed retry' using errcode='22023'; end if;
    return doc;
  end if;
  if (doc->>'revision')::bigint<>(change->>'revision')::bigint then raise exception 'Reload and review grading' using errcode='40001'; end if;
  if kind='rule' then
    if exists(select 1 from jsonb_array_elements(doc->'rules') r where r->>'id'=target) then raise exception 'Cannot overwrite saved version' using errcode='22023'; end if;
    if jsonb_array_length(doc->'rules')>=200 then raise exception 'Version limit reached' using errcode='22023'; end if;
    if jsonb_typeof(draft->'name') is distinct from 'string' or char_length(trim(draft->>'name')) not between 1 and 100
      or draft->>'rounding' is distinct from 'none' or jsonb_typeof(draft->'bands') is distinct from 'array'
      then raise exception 'Invalid grading system' using errcode='22023'; end if;
    scale:=public.mobile_grading_decimal(draft->'maximum',0.01,100);
    if jsonb_array_length(draft->'bands') not between 1 and 30 then raise exception 'Use 1–30 bands' using errcode='22023'; end if;
    for band in select b from jsonb_array_elements(draft->'bands') b loop
      label:=trim(band->>'label');
      if jsonb_typeof(band->'label') is distinct from 'string' or char_length(label) not between 1 and 30 or lower(label)=any(labels) then raise exception 'Grade labels must be unique' using errcode='22023'; end if;
      labels:=array_append(labels,lower(label));
      low:=public.mobile_grading_decimal(band->'lower',0,100); high:=public.mobile_grading_decimal(band->'upper',0,100); points:=public.mobile_grading_decimal(band->'points',0,scale);
      if high<=low then raise exception 'Invalid grade boundaries' using errcode='22023'; end if;
    end loop;
    for band in select b from jsonb_array_elements(draft->'bands') b order by (b->>'lower')::numeric loop
      low:=(band->>'lower')::numeric; high:=(band->>'upper')::numeric; points:=(band->>'points')::numeric;
      if low<>last_high then raise exception 'Gap or overlap at %',last_high using errcode='22023'; end if;
      if points<last_points then raise exception 'Points decrease as marks increase' using errcode='22023'; end if;
      last_high:=high;last_points:=points;
    end loop;
    if last_high<>100 then raise exception 'Bands must cover through 100' using errcode='22023'; end if;
    select r into prior from jsonb_array_elements(doc->'rules') r where r->>'id'=doc->>'defaultRule';
    record:=jsonb_build_object('id',target,'family',coalesce(prior->>'family',target),'version',coalesce((prior->>'version')::integer,0)+1,
      'name',trim(draft->>'name'),'maximum',draft->>'maximum','rounding','none','bands',(select jsonb_agg(b||jsonb_build_object('label',trim(b->>'label'))) from jsonb_array_elements(draft->'bands') b));
    if jsonb_typeof(change->'applyTo') is distinct from 'array' then raise exception 'Review affected courses' using errcode='22023'; end if;
    for course_id in select jsonb_array_elements_text(change->'applyTo') loop
      if course_id=any(ids) then raise exception 'Duplicate course' using errcode='22023'; end if;ids:=array_append(ids,course_id);
      select c into course from jsonb_array_elements(academic->'courses') c where c->>'id'=course_id;
      config:=coalesce(doc->'courses'->course_id,jsonb_build_object('ruleId','','assessments','[]'::jsonb,'target',null,'unsupported',false));
      if course is null or (course->>'archived')::boolean or public.mobile_grading_final(config) then raise exception 'Completed or archived course retains its version' using errcode='22023'; end if;
      doc:=jsonb_set(doc,array['courses',course_id],config||jsonb_build_object('ruleId',target));
    end loop;
    doc:=jsonb_set(doc,'{rules}',(doc->'rules')||jsonb_build_array(record));
    doc:=jsonb_set(doc,'{defaultRule}',to_jsonb(target));
  elsif kind='course' then
    if not exists(select 1 from jsonb_array_elements(academic->'courses') c where c->>'id'=target) then raise exception 'Course unavailable' using errcode='22023'; end if;
    rule_id:=draft->>'ruleId';
    if jsonb_typeof(draft->'ruleId') is distinct from 'string' or (rule_id<>'' and not exists(select 1 from jsonb_array_elements(doc->'rules') r where r->>'id'=rule_id))
      or jsonb_typeof(draft->'unsupported') is distinct from 'boolean' or jsonb_typeof(draft->'assessments') is distinct from 'array' then raise exception 'Invalid course grading' using errcode='22023'; end if;
    if jsonb_array_length(draft->'assessments')>100 then raise exception 'Assessment limit reached' using errcode='22023'; end if;
    for row_data in select a from jsonb_array_elements(draft->'assessments') a loop
      label:=row_data->>'id';
      if label is null or label !~ '^[0-9a-fA-F-]{36}$' or label=any(ids) then raise exception 'Invalid assessment identity' using errcode='22023'; end if;ids:=array_append(ids,label);
      if jsonb_typeof(row_data->'title') is distinct from 'string' or char_length(trim(row_data->>'title')) not between 1 and 160
        or row_data->>'type' is null or row_data->>'type' not in ('Quiz','Midterm','Final exam','Assignment','Project','Other') then raise exception 'Invalid assessment title/type' using errcode='22023'; end if;
      max_marks:=public.mobile_grading_decimal(row_data->'maximum',0.01,1000000);weight:=public.mobile_grading_decimal(row_data->'weight',0.01,100);
      score:=public.mobile_grading_decimal(row_data->'score',0,max_marks,true);increment:=public.mobile_grading_decimal(row_data->'increment',0.01,max_marks,true);
      if increment is not null and (mod(max_marks,increment)<>0 or (score is not null and mod(score,increment)<>0)) then raise exception 'Marks must follow the declared increment' using errcode='22023'; end if;
    end loop;
    if draft->'target' is distinct from 'null'::jsonb then
      if draft->'target'->>'kind'='raw' then perform public.mobile_grading_decimal(draft->'target'->'value',0,100);
      elsif draft->'target'->>'kind'='grade' then
        if jsonb_typeof(draft->'target'->'value') is distinct from 'string' or char_length(trim(draft->'target'->>'value'))=0 then raise exception 'Invalid target grade' using errcode='22023'; end if;
      else raise exception 'Invalid course target' using errcode='22023'; end if;
    end if;
    record:=jsonb_build_object('ruleId',rule_id,'unsupported',draft->'unsupported','assessments',draft->'assessments','target',draft->'target');
    doc:=jsonb_set(doc,array['courses',target],record);
  else
    if not exists(select 1 from jsonb_array_elements(academic->'periods') p where p->>'id'=target) then raise exception 'Period unavailable' using errcode='22023'; end if;
    select r into rule from jsonb_array_elements(doc->'rules') r where r->>'id'=draft->>'ruleId';
    if rule is null then raise exception 'Select a saved scale' using errcode='22023'; end if;
    perform public.mobile_grading_decimal(draft->'value',0,(rule->>'maximum')::numeric,true);
    doc:=jsonb_set(doc,array['goals',target],jsonb_build_object('ruleId',draft->>'ruleId','value',draft->>'value'));
  end if;
  doc:=jsonb_set(doc,'{revision}',to_jsonb((doc->>'revision')::bigint+1));
  doc:=jsonb_set(doc,array['receipts',operation],to_jsonb(change::text));
  update public.mobile_grading set document=doc,updated_at=now() where owner=student;
  return doc;
end $$;
revoke all on function public.mutate_mobile_grading(jsonb) from public,anon;
grant execute on function public.mutate_mobile_grading(jsonb) to authenticated;
commit;
