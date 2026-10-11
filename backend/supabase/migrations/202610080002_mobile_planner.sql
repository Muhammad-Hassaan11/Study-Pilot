-- Phase 3. Separate from web storage; apply after mobile_academics.
begin;
create table public.mobile_planner (
  owner uuid primary key references auth.users(id) on delete cascade,
  document jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.mobile_planner enable row level security;
revoke all on public.mobile_planner from anon, authenticated;
grant select on public.mobile_planner to authenticated;
create policy "Read own mobile planner" on public.mobile_planner for select to authenticated using ((select auth.uid()) = owner);

-- Resolve a wall time by round-tripping offsets around the date. Never silently normalize DST gaps.
create function public.mobile_wall_instant(day text, clock text, zone text, fold text) returns bigint
language plpgsql stable set search_path = '' as $$
declare wall timestamp; candidate timestamptz; choices timestamptz[];
begin
  if day is null or day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or day < '0001-01-01' or to_char(day::date,'YYYY-MM-DD') <> day
    or clock is null or clock !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or fold is null or fold not in ('','earlier','later')
    or not exists(select 1 from pg_catalog.pg_timezone_names where name=zone) then raise exception 'Invalid local date/time' using errcode='22023'; end if;
  wall := (day || ' ' || clock)::timestamp;
  select array_agg(distinct value order by value) into choices from (
    select (wall - ((sample at time zone zone) - (sample at time zone 'UTC'))) at time zone 'UTC' as value
    from generate_series((wall at time zone 'UTC') - interval '36 hours', (wall at time zone 'UTC') + interval '36 hours', interval '6 hours') sample
  ) candidates where value at time zone zone = wall;
  if coalesce(array_length(choices,1),0)=0 then raise exception 'Nonexistent local time' using errcode='22023'; end if;
  if array_length(choices,1)>1 and fold='' then raise exception 'Choose earlier or later repeated time' using errcode='22023'; end if;
  candidate := case when fold='later' then choices[array_length(choices,1)] else choices[1] end;
  return (extract(epoch from candidate)*1000)::bigint;
end $$;
revoke all on function public.mobile_wall_instant(text,text,text,text) from public, anon, authenticated;

create function public.mutate_mobile_planner(change jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  student uuid := auth.uid(); doc jsonb; academic jsonb; prior jsonb; record jsonb; draft jsonb := change->'draft';
  kind text := change->>'kind'; target text := change->>'id'; operation text := change->>'operation';
  collection text; idx integer; field text; course jsonb; period jsonb; old jsonb; versions jsonb; exceptions jsonb;
  start_day text; due bigint; rev bigint; occurrence_start bigint; local_today text;
begin
  if student is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if jsonb_typeof(change) is distinct from 'object' or octet_length(change::text)>16000
    or target is null or target !~ '^[0-9a-fA-F-]{36}$' or operation is null or operation !~ '^[0-9a-fA-F-]{36}$'
    or kind is null or kind not in ('class','occurrence','deadline','complete')
    or jsonb_typeof(change->'revision') is distinct from 'number' or (change->>'revision') !~ '^[0-9]+$'
    then raise exception 'Invalid change' using errcode='22023'; end if;
  -- Coordinate course references with concurrent academic changes before taking planner lock.
  select document into academic from public.mobile_academics where owner=student for update;
  if academic is null then raise exception 'Set up your courses first' using errcode='22023'; end if;
  insert into public.mobile_planner(owner,document) values(student,jsonb_build_object('owner',student::text,'revision',0,'series','[]'::jsonb,'deadlines','[]'::jsonb,'receipts','{}'::jsonb)) on conflict(owner) do nothing;
  select document into doc from public.mobile_planner where owner=student for update;
  if doc->'receipts' ? operation then
    if (doc->'receipts'->>operation)::jsonb <> change then raise exception 'Changed retry' using errcode='22023'; end if;
    return doc;
  end if;
  if (doc->>'revision')::bigint <> (change->>'revision')::bigint then raise exception 'Reload and review saved planner' using errcode='40001'; end if;
  collection := case when kind in ('deadline','complete') then 'deadlines' else 'series' end;
  select (ordinality-1)::integer,item into idx,prior from jsonb_array_elements(doc->collection) with ordinality entries(item,ordinality) where item->>'id'=target;
  if kind='complete' then
    if prior is null or jsonb_typeof(change->'done') is distinct from 'boolean' then raise exception 'Deadline unavailable' using errcode='22023'; end if;
    rev := (prior->>'revision')::bigint+1;
    record := prior || jsonb_build_object('done',change->'done','revision',rev,'reminderRevision',rev);
  else
    if jsonb_typeof(draft) is distinct from 'object' then raise exception 'Invalid draft' using errcode='22023'; end if;
    if kind in ('deadline','class') then
      select c into course from jsonb_array_elements(academic->'courses') c where c->>'id'=draft->>'courseId';
      if course is null then raise exception 'Course unavailable' using errcode='22023'; end if;
      if jsonb_typeof(draft->'timezone') is distinct from 'string' or not exists(select 1 from pg_catalog.pg_timezone_names where name=draft->>'timezone') then raise exception 'Invalid timezone' using errcode='22023'; end if;
    end if;
    if kind='deadline' then
      foreach field in array array['title','type','subtype','date','time','fold','notes'] loop
        if jsonb_typeof(draft->field) is distinct from 'string' then raise exception 'Invalid deadline field' using errcode='22023'; end if;
      end loop;
      if char_length(trim(draft->>'title')) not between 1 and 160 or char_length(draft->>'notes')>5000
        or draft->>'type' not in ('Assignment','Quiz','Exam','Project') or draft->>'subtype' not in ('','Lab report')
        or (draft->>'subtype'='Lab report' and draft->>'type'<>'Assignment') then raise exception 'Invalid deadline metadata' using errcode='22023'; end if;
      if jsonb_typeof(draft->'reminders') is distinct from 'array' then raise exception 'Invalid reminders' using errcode='22023'; end if;
      if jsonb_array_length(draft->'reminders')>8 or exists(select 1 from jsonb_array_elements(draft->'reminders') r where jsonb_typeof(r)<>'number' or r::text !~ '^[0-9]+$') then raise exception 'Invalid reminders' using errcode='22023'; end if;
      if exists(select 1 from jsonb_array_elements_text(draft->'reminders') r where r::numeric<=0 or r::numeric>525600)
        or (select count(distinct r) from jsonb_array_elements(draft->'reminders') r)<>jsonb_array_length(draft->'reminders') then raise exception 'Invalid reminders' using errcode='22023'; end if;
      due := public.mobile_wall_instant(draft->>'date',draft->>'time',draft->>'timezone',draft->>'fold');
      rev := coalesce((prior->>'revision')::bigint,0)+1;
      record := jsonb_build_object('id',target,'title',trim(draft->>'title'),'courseId',draft->>'courseId','type',draft->>'type','subtype',draft->>'subtype',
        'date',draft->>'date','time',draft->>'time','timezone',draft->>'timezone','fold',draft->>'fold','notes',draft->>'notes','reminders',draft->'reminders',
        'due',due,'done',coalesce(prior->'done','false'::jsonb),'revision',rev,'reminderRevision',rev);
    else
      foreach field in array array['start','end','room','fold'] loop
        if jsonb_typeof(draft->field) is distinct from 'string' then raise exception 'Invalid class field' using errcode='22023'; end if;
      end loop;
      if draft->>'start' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or draft->>'end' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or draft->>'end'<=draft->>'start' or char_length(draft->>'room')>160 or draft->>'fold' not in ('','earlier','later')
        or jsonb_typeof(draft->'cancelled') is distinct from 'boolean' then raise exception 'Invalid class timing' using errcode='22023'; end if;
      if kind='class' then
        start_day := change->>'from';
        if start_day is null or start_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or start_day<'0001-01-01' or to_char(start_day::date,'YYYY-MM-DD')<>start_day then raise exception 'Invalid recurrence date' using errcode='22023'; end if;
        select p into period from jsonb_array_elements(academic->'periods') p where p->>'id'=draft->>'periodId';
        if period is null or course->>'periodId'<>draft->>'periodId' then raise exception 'Period unavailable' using errcode='22023'; end if;
        if jsonb_typeof(draft->'days') is distinct from 'array' then raise exception 'Invalid weekdays' using errcode='22023'; end if;
        if jsonb_array_length(draft->'days') not between 1 and 7 or exists(select 1 from jsonb_array_elements(draft->'days') d where jsonb_typeof(d)<>'number' or d::text !~ '^[0-6]$')
          or (select count(distinct d) from jsonb_array_elements(draft->'days') d)<>jsonb_array_length(draft->'days') then raise exception 'Invalid weekdays' using errcode='22023'; end if;
        old := prior->'versions'->-1;
        if old is not null and (start_day<=to_char(now() at time zone (old->>'timezone'),'YYYY-MM-DD') or start_day<=to_char(now() at time zone (draft->>'timezone'),'YYYY-MM-DD')
          or start_day<old->>'from' or old->>'courseId'<>draft->>'courseId' or old->>'periodId'<>draft->>'periodId') then raise exception 'Preserve history and original course' using errcode='22023'; end if;
        if period->>'end'<>'' and start_day>period->>'end' then raise exception 'Recurrence starts after period end' using errcode='22023'; end if;
        select coalesce(jsonb_agg(v order by v->>'from'),'[]'::jsonb) into versions from jsonb_array_elements(coalesce(prior->'versions','[]'::jsonb)) v where v->>'from'<start_day;
        versions := versions || jsonb_build_array(jsonb_build_object('courseId',draft->>'courseId','periodId',draft->>'periodId','days',draft->'days','start',draft->>'start','end',draft->>'end',
          'timezone',draft->>'timezone','room',trim(draft->>'room'),'fold',draft->>'fold','cancelled',draft->'cancelled','from',start_day,'periodStart',period->>'start','periodEnd',period->>'end'));
        record := jsonb_build_object('id',target,'versions',versions,'exceptions',coalesce(prior->'exceptions','[]'::jsonb));
      else
        start_day := draft->>'date';
        if prior is null or start_day is null or start_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or start_day<'0001-01-01' or to_char(start_day::date,'YYYY-MM-DD')<>start_day then raise exception 'Occurrence unavailable' using errcode='22023'; end if;
        select v into old from jsonb_array_elements(prior->'versions') v where v->>'from'<=start_day order by v->>'from' desc limit 1;
        select e into record from jsonb_array_elements(prior->'exceptions') e where e->>'date'=start_day;
        if old is null or (record is null and (not (old->'days' @> to_jsonb(extract(dow from start_day::date)::integer)) or (old->>'periodStart'<>'' and start_day<old->>'periodStart') or (old->>'periodEnd'<>'' and start_day>old->>'periodEnd'))) then raise exception 'Occurrence unavailable' using errcode='22023'; end if;
        local_today := to_char(now() at time zone (old->>'timezone'),'YYYY-MM-DD');
        if start_day<local_today then raise exception 'Historical occurrence is immutable' using errcode='22023'; end if;
        begin
          occurrence_start := public.mobile_wall_instant(start_day,coalesce(record->>'start',old->>'start'),old->>'timezone',coalesce(record->>'fold',old->>'fold'));
        exception when sqlstate '22023' then occurrence_start := null; end;
        if occurrence_start <= extract(epoch from now())*1000 then raise exception 'Class already started' using errcode='22023'; end if;
        if not (draft->>'cancelled')::boolean then
          due := public.mobile_wall_instant(start_day,draft->>'start',old->>'timezone',draft->>'fold');
          if due<=extract(epoch from now())*1000 or public.mobile_wall_instant(start_day,draft->>'end',old->>'timezone',draft->>'fold')<=due then raise exception 'Choose a future start and later end' using errcode='22023'; end if;
        end if;
        select coalesce(jsonb_agg(e),'[]'::jsonb) into exceptions from jsonb_array_elements(prior->'exceptions') e where e->>'date'<>start_day;
        record := prior || jsonb_build_object('exceptions',exceptions || jsonb_build_array(jsonb_build_object('date',start_day,'start',draft->>'start','end',draft->>'end','room',trim(draft->>'room'),'fold',draft->>'fold','cancelled',draft->'cancelled')));
      end if;
    end if;
  end if;
  if idx is null then
    if jsonb_array_length(doc->collection)>=(case when collection='series' then 500 else 2000 end) then raise exception 'Planner record limit reached' using errcode='22023'; end if;
    doc := jsonb_set(doc,array[collection],(doc->collection)||jsonb_build_array(record));
  else doc := jsonb_set(doc,array[collection,idx::text],record); end if;
  doc := jsonb_set(doc,'{revision}',to_jsonb((doc->>'revision')::bigint+1));
  doc := jsonb_set(doc,array['receipts',operation],to_jsonb(change::text));
  update public.mobile_planner set document=doc,updated_at=now() where owner=student;
  return doc;
end $$;
revoke all on function public.mutate_mobile_planner(jsonb) from public, anon;
grant execute on function public.mutate_mobile_planner(jsonb) to authenticated;
commit;
