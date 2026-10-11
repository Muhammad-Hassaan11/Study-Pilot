-- Mobile academic storage. Apply after foundation; does not migrate the web SQLite planner.
begin;
create table public.mobile_academics (
  owner uuid primary key references auth.users(id) on delete cascade,
  document jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.mobile_academics enable row level security;
revoke all on public.mobile_academics from anon, authenticated;
grant select on public.mobile_academics to authenticated;
create policy "Read own mobile academics" on public.mobile_academics
  for select to authenticated using ((select auth.uid()) = owner);

-- Clients have no direct write privileges. Every mutation derives ownership from the JWT,
-- locks that owner's row, checks a revision, validates input, and records an atomic receipt.
create function public.mutate_mobile_academics(change jsonb) returns jsonb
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
    or target is null or target !~ '^[0-9a-fA-F-]{36}$'
    or operation is null or operation !~ '^[0-9a-fA-F-]{36}$'
    or kind is null or kind not in ('period','course','archive')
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
        'credits',value,'color',draft->>'color','periodId',draft->>'periodId','archived',coalesce(prior->'archived','false'::jsonb));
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
commit;
