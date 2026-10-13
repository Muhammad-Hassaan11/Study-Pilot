-- Phase 10: one canonical planner schema, used by manual and AI writes.
begin;
create function public.mobile_rules_v2(rules jsonb) returns void language plpgsql set search_path='' as $$
declare r jsonb;begin
 if jsonb_typeof(rules) is distinct from 'array' or jsonb_array_length(rules)>8 then raise exception 'Invalid reminder rules';end if;
 if (select count(distinct value->>'id') from jsonb_array_elements(rules))<>jsonb_array_length(rules) then raise exception 'Duplicate reminders';end if;
 for r in select value from jsonb_array_elements(rules) loop
  if coalesce(length(r->>'id'),0) not between 1 and 100 or r->>'kind' not in ('relative','absolute','at-due') or r->>'kind' is null then raise exception 'Invalid reminder';end if;
  if r->>'kind'='relative' and (coalesce(r->>'minutes','') !~ '^[0-9]+$' or (r->>'minutes')::numeric not between 1 and 525600) then raise exception 'Invalid reminder offset';end if;
  if r->>'kind'='absolute' then perform public.mobile_wall_instant(r->>'date',r->>'time',r->>'timezone',r->>'fold');end if;
 end loop;
end;$$;
create function public.mobile_deadline_due_v2(d jsonb) returns bigint language plpgsql set search_path='' as $$
declare k text:=coalesce(d->>'dueKind','datetime');begin
 perform public.mobile_rules_v2(coalesce(d->'reminderRules','[]'::jsonb));
 if k not in ('none','date','datetime') or (d->>'type'='Exam' and k='none') or (d->>'type'='Reminder' and k<>'datetime') then raise exception 'Invalid due type';end if;
 if char_length(coalesce(d->>'location',''))>160 then raise exception 'Location too long';end if;
 if coalesce(d->>'end','')<>'' and (k<>'datetime' or d->>'end' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or d->>'end'<=d->>'time') then raise exception 'Invalid end time';end if;
 if k='datetime' then return public.mobile_wall_instant(d->>'date',d->>'time',d->>'timezone',d->>'fold');end if;
 if coalesce(d->>'time','')<>'' or (k='none' and coalesce(d->>'date','')<>'') or jsonb_array_length(d->'reminders')>0 or exists(select 1 from jsonb_array_elements(coalesce(d->'reminderRules','[]'::jsonb)) r where r->>'kind'<>'absolute') then raise exception 'Untimed item cannot have relative reminders';end if;
 if k='date' then perform public.mobile_wall_instant(d->>'date','12:00',d->>'timezone','');end if;
 return 0;
end;$$;
create function public.mobile_schedule_extra_v2(d jsonb,start_day text) returns void language plpgsql set search_path='' as $$
begin
 perform public.mobile_rules_v2(coalesce(d->'reminderRules','[]'::jsonb));
 if coalesce(d->>'recurrence','weekly') not in ('once','weekly') or char_length(coalesce(d->>'instructor',''))>160 then raise exception 'Invalid schedule';end if;
 if coalesce(d->>'until','')<>'' then
  if d->>'until'<start_day then raise exception 'End precedes start';end if;
  perform public.mobile_wall_instant(d->>'until','12:00',d->>'timezone','');
 end if;
end;$$;
create or replace function public.mobile_planner_v2_internal(change jsonb) returns jsonb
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
  if academic is null then academic:=jsonb_build_object('courses','[]'::jsonb,'periods','[]'::jsonb); end if;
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
    if (old->>'recurrence'='once' and start_day<>old->>'from') or (coalesce(old->>'until','')<>'' and start_day>old->>'until') then raise exception 'Occurrence unavailable';end if;
    select e into record from jsonb_array_elements(prior->'exceptions') e where e->>'date'=start_day;
    if record is null then
      if not (old->'days' @> jsonb_build_array(extract(dow from start_day::date)::integer))
        or (old->>'periodStart' <> '' and start_day < old->>'periodStart') or (old->>'periodEnd' <> '' and start_day > old->>'periodEnd') then raise exception 'Occurrence unavailable' using errcode='22023'; end if;
      record := old;
    else record := old || record;
    end if;
    if not exists(select 1 from jsonb_array_elements(academic->'courses') c where c->>'id'=old->>'courseId' and c->>'periodId'=old->>'periodId') then raise exception 'Course unavailable' using errcode='22023'; end if;
    occurrence_start := public.mobile_wall_instant(start_day,record->>'start',old->>'timezone',record->>'fold');
    if prior ? 'removedFrom' and occurrence_start>=(prior->>'removedFrom')::bigint and not coalesce(prior->'preservedDates','[]'::jsonb) ? start_day then raise exception 'Removed occurrence cannot be marked';end if;
    due := public.mobile_wall_instant(start_day,record->>'end',old->>'timezone',record->>'fold');
    if (record->>'cancelled')::boolean or due <= occurrence_start or occurrence_start > (extract(epoch from now())*1000)::bigint then raise exception 'Only started held classes can be marked' using errcode='22023'; end if;
    field := target || ':' || start_day;
    rev := coalesce((doc->'attendance'->field->>'revision')::bigint,0)+1;
    doc := jsonb_set(doc,'{attendance}',coalesce(doc->'attendance','{}'::jsonb) || jsonb_build_object(field,jsonb_build_object('status',change->>'status','revision',rev)));
    doc := doc || jsonb_build_object('schemaVersion',2);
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
      if (course is null and not (kind='deadline' and draft->>'courseId'='')) or (course->>'archived')::boolean then raise exception 'Course unavailable' using errcode='22023'; end if;
      if jsonb_typeof(draft->'timezone') is distinct from 'string' or not exists(select 1 from pg_catalog.pg_timezone_names where name=draft->>'timezone') then raise exception 'Invalid timezone' using errcode='22023'; end if;
    end if;
    if kind='deadline' then
      foreach field in array array['title','type','subtype','date','time','fold','notes'] loop
        if jsonb_typeof(draft->field) is distinct from 'string' then raise exception 'Invalid deadline field' using errcode='22023'; end if;
      end loop;
      if char_length(trim(draft->>'title')) not between 1 and 160 or char_length(draft->>'notes')>5000
        or draft->>'type' not in ('Task','Assignment','Quiz','Exam','Project','Reminder') or draft->>'subtype' not in ('','Lab report')
        or (draft->>'subtype'='Lab report' and draft->>'type'<>'Assignment') then raise exception 'Invalid deadline metadata' using errcode='22023'; end if;
      if jsonb_typeof(draft->'reminders') is distinct from 'array' then raise exception 'Invalid reminders' using errcode='22023'; end if;
      if jsonb_array_length(draft->'reminders')>8 or exists(select 1 from jsonb_array_elements(draft->'reminders') r where jsonb_typeof(r)<>'number' or r::text !~ '^[0-9]+$') then raise exception 'Invalid reminders' using errcode='22023'; end if;
      if exists(select 1 from jsonb_array_elements_text(draft->'reminders') r where r::numeric<=0 or r::numeric>525600)
        or (select count(distinct r) from jsonb_array_elements(draft->'reminders') r)<>jsonb_array_length(draft->'reminders') then raise exception 'Invalid reminders' using errcode='22023'; end if;
      due := public.mobile_deadline_due_v2(draft);
      rev := coalesce((prior->>'revision')::bigint,0)+1;
      record := jsonb_build_object('id',target,'title',trim(draft->>'title'),'courseId',draft->>'courseId','type',draft->>'type','subtype',draft->>'subtype',
        'date',draft->>'date','time',draft->>'time','timezone',draft->>'timezone','fold',draft->>'fold','notes',draft->>'notes','reminders',draft->'reminders',
        'dueKind',coalesce(draft->>'dueKind','datetime'),'location',coalesce(draft->>'location',''),'end',coalesce(draft->>'end',''),'reminderRules',coalesce(draft->'reminderRules','[]'::jsonb),'due',due,'done',coalesce(prior->'done','false'::jsonb),'revision',rev,'reminderRevision',rev);
    else
      perform public.mobile_rules_v2(coalesce(draft->'reminderRules','[]'::jsonb));
      if char_length(coalesce(draft->>'instructor',''))>160 then raise exception 'Instructor too long';end if;
      foreach field in array array['start','end','room','fold'] loop
        if jsonb_typeof(draft->field) is distinct from 'string' then raise exception 'Invalid class field' using errcode='22023'; end if;
      end loop;
      if draft->>'start' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or draft->>'end' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or draft->>'end'<=draft->>'start' or char_length(draft->>'room')>160 or draft->>'fold' not in ('','earlier','later')
        or jsonb_typeof(draft->'cancelled') is distinct from 'boolean' then raise exception 'Invalid class timing' using errcode='22023'; end if;
      if kind='class' then
        perform public.mobile_schedule_extra_v2(draft,change->>'from');
        start_day := change->>'from';
        if start_day is null or start_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or start_day<'0001-01-01' or to_char(start_day::date,'YYYY-MM-DD')<>start_day then raise exception 'Invalid recurrence date' using errcode='22023'; end if;
        select p into period from jsonb_array_elements(academic->'periods') p where p->>'id'=draft->>'periodId';
        if period is null or course->>'periodId'<>draft->>'periodId' then raise exception 'Period unavailable' using errcode='22023'; end if;
        if coalesce(draft->>'until','')<>'' and period->>'end'<>'' and draft->>'until'>period->>'end' then raise exception 'Recurrence ends after period end';end if;
        if jsonb_typeof(draft->'days') is distinct from 'array' then raise exception 'Invalid weekdays' using errcode='22023'; end if;
        if jsonb_array_length(draft->'days') not between 1 and 7 or exists(select 1 from jsonb_array_elements(draft->'days') d where jsonb_typeof(d)<>'number' or d::text !~ '^[0-6]$')
          or (select count(distinct d) from jsonb_array_elements(draft->'days') d)<>jsonb_array_length(draft->'days') then raise exception 'Invalid weekdays' using errcode='22023'; end if;
        old := prior->'versions'->-1;
        if old is not null and (start_day<=to_char(now() at time zone (old->>'timezone'),'YYYY-MM-DD') or start_day<=to_char(now() at time zone (draft->>'timezone'),'YYYY-MM-DD')
          or start_day<old->>'from' or old->>'courseId'<>draft->>'courseId' or old->>'periodId'<>draft->>'periodId') then raise exception 'Preserve history and original course' using errcode='22023'; end if;
        if period->>'end'<>'' and start_day>period->>'end' then raise exception 'Recurrence starts after period end' using errcode='22023'; end if;
        select coalesce(jsonb_agg(v order by v->>'from'),'[]'::jsonb) into versions from jsonb_array_elements(coalesce(prior->'versions','[]'::jsonb)) v where v->>'from'<start_day;
        versions := versions || jsonb_build_array(jsonb_build_object('courseId',draft->>'courseId','periodId',draft->>'periodId','days',draft->'days','start',draft->>'start','end',draft->>'end',
          'timezone',draft->>'timezone','room',trim(draft->>'room'),'fold',draft->>'fold','cancelled',draft->'cancelled','from',start_day,'periodStart',period->>'start','periodEnd',period->>'end','recurrence',coalesce(draft->>'recurrence','weekly'),'until',coalesce(draft->>'until',''),'instructor',coalesce(draft->>'instructor',''),'reminderRules',coalesce(draft->'reminderRules','[]'::jsonb)));
        record := coalesce(prior,'{}'::jsonb) || jsonb_build_object('id',target,'versions',versions,'exceptions',coalesce(prior->'exceptions','[]'::jsonb));
      else
        start_day := draft->>'date';
        if prior is null or start_day is null or start_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or start_day<'0001-01-01' or to_char(start_day::date,'YYYY-MM-DD')<>start_day then raise exception 'Occurrence unavailable' using errcode='22023'; end if;
        select v into old from jsonb_array_elements(prior->'versions') v where v->>'from'<=start_day order by v->>'from' desc limit 1;
        select e into record from jsonb_array_elements(prior->'exceptions') e where e->>'date'=start_day;
        if old->>'recurrence'='once' and start_day<>old->>'from' or coalesce(old->>'until','')<>'' and start_day>old->>'until' then raise exception 'Occurrence unavailable';end if;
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
        record := prior || jsonb_build_object('exceptions',exceptions || jsonb_build_array(jsonb_build_object('date',start_day,'start',draft->>'start','end',draft->>'end','room',trim(draft->>'room'),'fold',draft->>'fold','cancelled',draft->'cancelled','instructor',coalesce(draft->>'instructor',old->>'instructor',''),'reminderRules',coalesce(draft->'reminderRules',record->'reminderRules',old->'reminderRules','[]'::jsonb))));
      end if;
    end if;
  end if;
  if idx is null then
    if jsonb_array_length(doc->collection)>=(case when collection='series' then 500 else 2000 end) then raise exception 'Planner record limit reached' using errcode='22023'; end if;
    doc := jsonb_set(doc,array[collection],(doc->collection)||jsonb_build_array(record));
  else doc := jsonb_set(doc,array[collection,idx::text],record); end if;
  doc := doc || jsonb_build_object('schemaVersion',2);
  doc := jsonb_set(doc,'{revision}',to_jsonb((doc->>'revision')::bigint+1));
  doc := jsonb_set(doc,array['receipts',operation],to_jsonb(change::text));
  update public.mobile_planner set document=doc,updated_at=now() where owner=student;
  return doc;
end $$;

revoke all on function public.mobile_rules_v2(jsonb),public.mobile_deadline_due_v2(jsonb),public.mobile_schedule_extra_v2(jsonb,text),public.mobile_planner_v2_internal(jsonb) from public,anon,authenticated;
create function public.mutate_mobile_planner_v2(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform public.mobile_require_google();perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));return public.mobile_planner_v2_internal(change);end;$$;
revoke all on function public.mutate_mobile_planner_v2(jsonb) from public,anon;
grant execute on function public.mutate_mobile_planner_v2(jsonb) to authenticated;
-- Older clients cannot replace new variants with a legacy draft.
create or replace function public.mutate_mobile_planner(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform public.mobile_require_google();perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if exists(select 1 from public.mobile_planner where owner=auth.uid() and document->>'schemaVersion'='2') then raise exception 'Update StudyPilot before editing this planner' using errcode='22023';end if;
 return public.restricted_mutate_mobile_planner(change);
end;$$;
create or replace function public.mobile_restore_conflicts(student uuid,course text) returns jsonb
language sql stable security definer set search_path='' as $$
 with source as (select document from public.mobile_planner where owner=student),
 dates as (select generate_series(current_date,current_date+56,interval '1 day')::date study_date),
 candidates as (
  select d.study_date,s.value->>'id' id,v.value->>'courseId' course_id,
   (s.value->>'removedFrom')::numeric removed_from,
   coalesce(e.value->>'start',v.value->>'start') start_time,
   coalesce(e.value->>'end',v.value->>'end') end_time,
   v.value->>'timezone' zone,coalesce(e.value->>'fold',v.value->>'fold') fold
  from source p cross join dates d cross join lateral jsonb_array_elements(coalesce(p.document->'series','[]')) s(value)
  cross join lateral (select item value from jsonb_array_elements(s.value->'versions') item where item->>'from'<=d.study_date::text order by item->>'from' desc limit 1) v
  left join lateral (select item value from jsonb_array_elements(coalesce(s.value->'exceptions','[]')) item where item->>'date'=d.study_date::text limit 1) e on true
  where not coalesce((v.value->>'cancelled')::boolean,false)
   and not coalesce((e.value->>'cancelled')::boolean,false)
   and ((v.value->>'recurrence'='once' and d.study_date::text=v.value->>'from') or (coalesce(v.value->>'recurrence','weekly')='weekly' and v.value->'days' @> jsonb_build_array(extract(dow from d.study_date)::integer)))
   and (coalesce(v.value->>'until','')='' or d.study_date::text<=v.value->>'until')
   and (coalesce(v.value->>'periodStart','')='' or d.study_date::text>=v.value->>'periodStart')
   and (coalesce(v.value->>'periodEnd','')='' or d.study_date::text<=v.value->>'periodEnd')
 ),
 relevant as (
  select c.* from candidates c
  where case
   when c.removed_from is null then true
   when c.removed_from>=(extract(epoch from c.study_date::timestamp)+38*3600)*1000 then true
   when c.removed_from<=(extract(epoch from c.study_date::timestamp)-14*3600)*1000 then false
   else c.removed_from>public.mobile_wall_instant(c.study_date::text,c.start_time,c.zone,c.fold)
  end
   and (c.course_id=course or exists(select 1 from public.mobile_academics a cross join lateral jsonb_array_elements(a.document->'courses') item where a.owner=student and item->>'id'=c.course_id and coalesce((item->>'archived')::boolean,false)=false))
 ),
 conflicts as (
  select jsonb_build_object('date',a.study_date,'series',a.id,'otherSeries',b.id) detail
  from relevant a join relevant b on b.study_date=a.study_date and b.id<>a.id and b.course_id<>course
  where a.course_id=course
   and (a.study_date>current_date or a.start_time>((now() at time zone a.zone)::time)::text)
   and case when a.zone=b.zone then a.start_time<b.end_time and b.start_time<a.end_time
    else public.mobile_wall_instant(a.study_date::text,a.start_time,a.zone,a.fold)<public.mobile_wall_instant(b.study_date::text,b.end_time,b.zone,b.fold)
     and public.mobile_wall_instant(b.study_date::text,b.start_time,b.zone,b.fold)<public.mobile_wall_instant(a.study_date::text,a.end_time,a.zone,a.fold) end
  order by a.study_date,a.id,b.id limit 50
 )
 select coalesce(jsonb_agg(detail),'[]'::jsonb) from conflicts;
$$;
revoke all on function public.mobile_restore_conflicts(uuid,text) from public,anon,authenticated;


commit;
