-- Account-owned Focus journal. Clients can read their document, never write credit.
begin;
create table public.mobile_study (
  owner uuid primary key references auth.users(id) on delete cascade,
  document jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.mobile_study_operations (
  owner uuid references auth.users(id) on delete cascade,
  id uuid not null, payload jsonb not null, primary key(owner,id)
);
alter table public.mobile_study enable row level security;
alter table public.mobile_study_operations enable row level security;
revoke all on public.mobile_study, public.mobile_study_operations from anon, authenticated;
grant select on public.mobile_study to authenticated;
create policy "Read own study history" on public.mobile_study for select to authenticated using ((select auth.uid())=owner);

create function public.mutate_mobile_study(change jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  student uuid:=auth.uid(); doc jsonb; receipt jsonb; s jsonb; prior jsonb; other jsonb;
  kind text:=change->>'kind'; target text:=change->>'sessionId'; operation uuid:=(change->>'id')::uuid;
  instant numeric:=(change->>'at')::numeric; rev integer:=(change->>'revision')::integer;
  idx integer; active numeric; finish numeric; zone text; conflict boolean:=false;
begin
  if student is null or change->>'owner' is distinct from student::text then raise exception 'Study account changed' using errcode='28000'; end if;
  if octet_length(change::text)>10000 or operation is null or instant is null or instant<0 or instant>extract(epoch from clock_timestamp())*1000+60000 or rev is null or kind is null or kind not in ('start','pause','resume','end','complete','preferences') then raise exception 'Invalid study operation' using errcode='22023'; end if;
  insert into public.mobile_study(owner,document) values(student,jsonb_build_object('owner',student::text,'sessions','[]'::jsonb,'credits','[]'::jsonb,'goal',100,'reminder',false,'preferenceRevision',0)) on conflict do nothing;
  select document into doc from public.mobile_study where owner=student for update;
  select payload into receipt from public.mobile_study_operations where owner=student and id=operation;
  if receipt is not null then
    if receipt<>change then raise exception 'Changed operation retry' using errcode='22023'; end if;
    return doc;
  end if;
  if kind='preferences' then
    if rev<>(doc->>'preferenceRevision')::integer then raise exception 'Study preferences changed; reload and review' using errcode='40001'; end if;
    if jsonb_typeof(change->'goal') is distinct from 'number' or (change->>'goal') !~ '^[0-9]+$' or (change->>'goal')::integer not between 25 and 480 or (change->>'goal')::integer%5<>0 or jsonb_typeof(change->'reminder') is distinct from 'boolean' then raise exception 'Use 25–480 minutes in steps of 5' using errcode='22023'; end if;
    doc:=doc||jsonb_build_object('goal',(change->>'goal')::integer,'reminder',change->'reminder','preferenceRevision',rev+1);
  else
    if target is null or target !~ '^[0-9a-fA-F-]{36}$' then raise exception 'Invalid session ID' using errcode='22023'; end if;
    select (ordinality-1)::integer,item into idx,prior from jsonb_array_elements(doc->'sessions') with ordinality as entries(item,ordinality) where item->>'id'=target;
    if kind='start' then
      if prior is not null then raise exception 'Session already exists' using errcode='40001'; end if;
      s:=change->'session'; zone:=s->>'timezone';
      if jsonb_typeof(s) is distinct from 'object' or s->>'owner' is distinct from student::text or s->>'id' is distinct from target or coalesce(s->>'setId','') !~ '^[0-9a-fA-F-]{36}$' or jsonb_typeof(s->'ordinal') is distinct from 'number' or (s->>'ordinal')::integer not between 1 and 4 or jsonb_typeof(s->'courseName') is distinct from 'string' or char_length(trim(s->>'courseName')) not between 1 and 160 or not exists(select 1 from pg_timezone_names where name=zone) then raise exception 'Invalid focus session' using errcode='22023'; end if;
      -- Reconstruct timing and status; never accept client-provided accumulated credit.
      s:=jsonb_build_object('id',target,'owner',student::text,'courseId',s->'courseId','courseName',s->>'courseName','setId',s->>'setId','ordinal',(s->>'ordinal')::integer,'duration',1500,'status','running','active',0,'resumed',instant,'expiry',instant+1500000,'finished',null,'timezone',zone,'revision',0,'created',instant,'updated',instant);
      -- Serialize all devices on the owner row. The first canonical accepted session wins.
      -- Completed canonical sessions also prevent delayed offline overlapping credit.
      select item into other from jsonb_array_elements(doc->'sessions') item where item->>'status' in ('running','paused') or (item->>'status'='completed' and (item->>'finished')::numeric>instant) limit 1;
      if other is not null then s:=s||jsonb_build_object('status','ended','finished',instant,'resumed',null,'expiry',null,'conflict',true); end if;
      doc:=jsonb_set(doc,'{sessions}',(doc->'sessions')||jsonb_build_array(s));
    else
      if prior is null then raise exception 'Session unavailable' using errcode='40001'; end if;
      if coalesce((prior->>'conflict')::boolean,false) then
        -- Preserve the losing record and acknowledge queued transitions without credit.
        conflict:=true;
      else
        if rev<>(prior->>'revision')::integer or prior->>'status' not in ('running','paused') then raise exception 'Session changed; reload and review' using errcode='40001'; end if;
        if instant<(prior->>'updated')::numeric and kind<>'end' then raise exception 'Clock reversal; end without credit' using errcode='22023'; end if;
        active:=least(1500,(prior->>'active')::numeric+case when prior->>'status'='running' then greatest(0,instant-(prior->>'resumed')::numeric)/1000 else 0 end);
        s:=prior||jsonb_build_object('revision',rev+1,'updated',instant);
        if kind='pause' and prior->>'status'='running' and active<1500 then s:=s||jsonb_build_object('status','paused','active',active,'resumed',null,'expiry',null);
        elsif kind='resume' and prior->>'status'='paused' then s:=s||jsonb_build_object('status','running','resumed',instant,'expiry',instant+(1500-active)*1000);
        elsif kind='end' then s:=s||jsonb_build_object('status','ended','active',active,'resumed',null,'expiry',null,'finished',instant);
        elsif kind='complete' and prior->>'status'='running' and active>=1500 then
          finish:=(prior->>'expiry')::numeric; zone:=prior->>'timezone';
          s:=s||jsonb_build_object('status','completed','active',1500,'resumed',null,'finished',finish);
          if not exists(select 1 from jsonb_array_elements(doc->'credits') c where c->>'sessionId'=target) then
            doc:=jsonb_set(doc,'{credits}',(doc->'credits')||jsonb_build_array(jsonb_build_object('sessionId',target,'seconds',1500,'at',finish,'timezone',zone,'date',to_char(to_timestamp(finish/1000) at time zone zone,'YYYY-MM-DD'))));
          end if;
        else raise exception 'Invalid focus transition' using errcode='22023'; end if;
        doc:=jsonb_set(doc,array['sessions',idx::text],s);
      end if;
    end if;
  end if;
  insert into public.mobile_study_operations(owner,id,payload) values(student,operation,change);
  update public.mobile_study set document=doc,updated_at=now() where owner=student;
  return doc;
end;
$$;
revoke all on function public.mutate_mobile_study(jsonb) from public;
grant execute on function public.mutate_mobile_study(jsonb) to authenticated;
commit;
