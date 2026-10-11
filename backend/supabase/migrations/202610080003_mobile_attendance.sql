-- Phase 4: owner-scoped attendance with atomic revision and retry checks.
begin;
create or replace function public.mutate_mobile_academics(change jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  student uuid := auth.uid();
  doc jsonb; prior jsonb; record jsonb; draft jsonb := change->'draft';
  kind text := change->>'kind'; target text := change->>'id'; operation text := change->>'operation';
  collection text; item_index integer; field text; value text;
begin
  if student is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if jsonb_typeof(change) is distinct from 'object' or octet_length(change::text) > 10000
    or target is null or (target !~ '^[0-9a-fA-F-]{36}$' and not (kind='defaultAttendance' and target='default'))
    or operation is null or operation !~ '^[0-9a-fA-F-]{36}$'
    or kind is null or kind not in ('period','course','archive','requirement','defaultAttendance')
    or jsonb_typeof(change->'revision') is distinct from 'number'
    or (change->>'revision') !~ '^[0-9]+$'
    then raise exception 'Invalid change' using errcode='22023'; end if;
  insert into public.mobile_academics(owner, document) values (student,
    jsonb_build_object('owner',student::text,'revision',0,'periods','[]'::jsonb,'courses','[]'::jsonb,'receipts','{}'::jsonb))
    on conflict (owner) do nothing;
  select document into doc from public.mobile_academics where owner=student for update;
  if doc->'receipts' ? operation then
    if (doc->'receipts'->>operation)::jsonb <> change then raise exception 'Changed retry' using errcode='22023'; end if;
    return doc;
  end if;
  if (doc->>'revision')::bigint <> (change->>'revision')::bigint then
    raise exception 'Saved data changed; reload and review' using errcode='40001';
  end if;
  if kind in ('requirement','defaultAttendance') then
    value := change->>'value';
    if jsonb_typeof(change->'value') is distinct from 'string' then raise exception 'Invalid requirement' using errcode='22023'; end if;
    if value <> '' then
      if value !~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' then raise exception 'Invalid requirement' using errcode='22023'; end if;
      if value::numeric > 100 then raise exception 'Invalid requirement' using errcode='22023'; end if;
    end if;
    if kind='defaultAttendance' then doc := jsonb_set(doc,'{defaultAttendance}',to_jsonb(value));
    else
      select (ordinality-1)::integer into item_index from jsonb_array_elements(doc->'courses') with ordinality entries(item,ordinality) where item->>'id'=target;
      if item_index is null then raise exception 'Course unavailable' using errcode='22023'; end if;
      doc := jsonb_set(doc,array['courses',item_index::text,'attendanceRequirement'],to_jsonb(value));
    end if;
    doc := jsonb_set(doc,'{revision}',to_jsonb((doc->>'revision')::bigint+1));
    doc := jsonb_set(doc,array['receipts',operation],to_jsonb(change::text));
    update public.mobile_academics set document=doc,updated_at=now() where owner=student;
    return doc;
  end if;
  collection := case when kind='period' then 'periods' else 'courses' end;
  select (ordinality-1)::integer, item into item_index, prior
    from jsonb_array_elements(doc->collection) with ordinality as entries(item, ordinality)
    where item->>'id'=target;
  if kind='archive' then
    if prior is null or jsonb_typeof(change->'archived') is distinct from 'boolean' then raise exception 'Invalid course' using errcode='22023'; end if;
    record := prior || jsonb_build_object('archived',change->'archived');
  else
    if jsonb_typeof(draft) is distinct from 'object' or jsonb_typeof(draft->'name') is distinct from 'string'
      or char_length(trim(draft->>'name')) not between 1 and (case when kind='period' then 100 else 160 end)
      then raise exception 'Invalid name' using errcode='22023'; end if;
    if kind='period' then
      foreach field in array array['start','end'] loop
        if jsonb_typeof(draft->field) is distinct from 'string' then raise exception 'Invalid date' using errcode='22023'; end if;
        value := draft->>field;
        if value <> '' then
          if value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or value < '0001-01-01' or to_char(value::date,'YYYY-MM-DD') <> value then
            raise exception 'Invalid date' using errcode='22023';
          end if;
        end if;
      end loop;
      if draft->>'start' <> '' and draft->>'end' <> '' and draft->>'end' < draft->>'start' then raise exception 'Dates out of order' using errcode='22023'; end if;
      record := jsonb_build_object('id',target,'name',trim(draft->>'name'),'start',draft->>'start','end',draft->>'end');
    else
      foreach field in array array['periodId','code','credits','color'] loop
        if jsonb_typeof(draft->field) is distinct from 'string' then raise exception 'Invalid course field' using errcode='22023'; end if;
      end loop;
      if not exists(select 1 from jsonb_array_elements(doc->'periods') p where p->>'id'=draft->>'periodId') then raise exception 'Period unavailable' using errcode='22023'; end if;
      if prior is not null and prior->>'periodId' <> draft->>'periodId' then raise exception 'Course period is immutable' using errcode='22023'; end if;
      if char_length(trim(draft->>'code')) > 40 or draft->>'color' not in ('','#83D5B0','#B3ACFF','#FFC35C','#8ABDEA','#EFAAB9') then raise exception 'Invalid course metadata' using errcode='22023'; end if;
      value := draft->>'credits';
      if value <> '' then
        if value !~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' then raise exception 'Invalid credits' using errcode='22023'; end if;
        if value::numeric <= 0 or value::numeric > 999.99 then raise exception 'Invalid credits' using errcode='22023'; end if;
      end if;
      record := jsonb_build_object('id',target,'name',trim(draft->>'name'),'code',trim(draft->>'code'),
        'credits',value,'color',draft->>'color','periodId',draft->>'periodId','archived',coalesce(prior->'archived','false'::jsonb),'attendanceRequirement',case when prior is null then coalesce(doc->>'defaultAttendance','') else coalesce(prior->>'attendanceRequirement','') end);
    end if;
  end if;
  if item_index is null then
    if jsonb_array_length(doc->collection) >= (case when kind='period' then 100 else 500 end) then raise exception 'Preview record limit reached' using errcode='22023'; end if;
    doc := jsonb_set(doc,array[collection],(doc->collection)||jsonb_build_array(record));
  else
    doc := jsonb_set(doc,array[collection,item_index::text],record);
  end if;
  doc := jsonb_set(doc,'{revision}',to_jsonb((doc->>'revision')::bigint+1));
  doc := jsonb_set(doc,array['receipts',operation],to_jsonb(change::text));
  update public.mobile_academics set document=doc,updated_at=now() where owner=student;
  return doc;
end;
$$;
revoke all on function public.mutate_mobile_academics(jsonb) from public, anon;
grant execute on function public.mutate_mobile_academics(jsonb) to authenticated;

create or replace function public.mutate_mobile_planner(change jsonb) returns jsonb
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
    or kind is null or kind not in ('class','occurrence','deadline','complete','attendance')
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
  if kind='attendance' then
    start_day := change->>'date';
    if start_day is null or start_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or start_day < '0001-01-01' or to_char(start_day::date,'YYYY-MM-DD') <> start_day
      or change->>'status' is null or change->>'status' not in ('Attended','Missed','Unmarked') then raise exception 'Invalid attendance' using errcode='22023'; end if;
    select s into prior from jsonb_array_elements(doc->'series') s where s->>'id'=target;
    select v into old from jsonb_array_elements(prior->'versions') v where v->>'from' <= start_day order by v->>'from' desc limit 1;
    if old is null then raise exception 'Occurrence unavailable' using errcode='22023'; end if;
    select e into record from jsonb_array_elements(prior->'exceptions') e where e->>'date'=start_day;
    if record is null then
      if not (old->'days' @> jsonb_build_array(extract(dow from start_day::date)::integer))
        or (old->>'periodStart' <> '' and start_day < old->>'periodStart') or (old->>'periodEnd' <> '' and start_day > old->>'periodEnd') then raise exception 'Occurrence unavailable' using errcode='22023'; end if;
      record := old;
    else record := old || record;
    end if;
    if not exists(select 1 from jsonb_array_elements(academic->'courses') c where c->>'id'=old->>'courseId' and c->>'periodId'=old->>'periodId') then raise exception 'Course unavailable' using errcode='22023'; end if;
    occurrence_start := public.mobile_wall_instant(start_day,record->>'start',old->>'timezone',record->>'fold');
    due := public.mobile_wall_instant(start_day,record->>'end',old->>'timezone',record->>'fold');
    if (record->>'cancelled')::boolean or due <= occurrence_start or occurrence_start > (extract(epoch from now())*1000)::bigint then raise exception 'Only started held classes can be marked' using errcode='22023'; end if;
    field := target || ':' || start_day;
    rev := coalesce((doc->'attendance'->field->>'revision')::bigint,0)+1;
    doc := jsonb_set(doc,'{attendance}',coalesce(doc->'attendance','{}'::jsonb) || jsonb_build_object(field,jsonb_build_object('status',change->>'status','revision',rev)));
    doc := jsonb_set(doc,'{revision}',to_jsonb((doc->>'revision')::bigint+1));
    doc := jsonb_set(doc,array['receipts',operation],to_jsonb(change::text));
    update public.mobile_planner set document=doc,updated_at=now() where owner=student;
    return doc;
  end if;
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
