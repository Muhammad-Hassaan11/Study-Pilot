begin;

create table public.mobile_device_imports (
 owner uuid not null references auth.users(id),
 import_id uuid not null,
 fingerprint text not null,
 result jsonb not null,
 imported_at timestamptz not null default now(),
 primary key(owner,import_id)
);
alter table public.mobile_device_imports enable row level security;
revoke all on public.mobile_device_imports from public,anon,authenticated;

-- A device workspace has no server identity. Possession of its local bytes is
-- sufficient only to import personal records into the signed-in Google account.
-- It never confers membership or ownership in a shared room.
create function public.mobile_import_device(payload jsonb,import_id uuid,preview_only boolean default true) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare student uuid:=auth.uid();source text;a jsonb;p jsonb;g jsonb;s jsonb;da jsonb;dp jsonb;dg jsonb;ds jsonb;mapping jsonb:='{}';ident text;receipt public.mobile_device_imports;fingerprint text;result jsonb;
begin
 perform public.mobile_require_google();
 if payload is null or octet_length(payload::text)>5000000 then raise exception 'Device import exceeds the supported 5 MB limit' using errcode='22023';end if;
 source:=payload->>'deviceId';
 if source is null or source !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Device identity is invalid' using errcode='22023';end if;
 a:=payload->'academics';p:=payload->'planner';g:=payload->'grading';s:=nullif(payload->'study','null'::jsonb);
 if a->>'owner' is distinct from source or p->>'owner' is distinct from source or g->>'owner' is distinct from source or (s is not null and s->>'owner' is distinct from source) then raise exception 'Device records do not belong to one workspace' using errcode='22023';end if;
 if jsonb_typeof(a->'courses')<>'array' or jsonb_typeof(a->'periods')<>'array' or jsonb_typeof(p->'series')<>'array' or jsonb_typeof(p->'deadlines')<>'array' or jsonb_typeof(g->'rules')<>'array' or jsonb_typeof(g->'courses')<>'object' or (s is not null and (jsonb_typeof(s->'sessions')<>'array' or jsonb_typeof(s->'credits')<>'array')) then raise exception 'Device records are incomplete' using errcode='22023';end if;
 if jsonb_array_length(a->'courses')>1000 or jsonb_array_length(p->'series')>3000 or jsonb_array_length(p->'deadlines')>10000 then raise exception 'Device inventory exceeds supported limits; contact support for a reviewed import' using errcode='22023';end if;
 if exists(select 1 from jsonb_array_elements(a->'courses') c where not exists(select 1 from jsonb_array_elements(a->'periods') period where period->>'id'=c->>'periodId')) then raise exception 'A device course has no academic period; repair it on the original device before import' using errcode='22023';end if;
 if s is not null and exists(select 1 from jsonb_array_elements(s->'credits') credit where (credit->>'seconds')::integer<>1500 or not exists(select 1 from jsonb_array_elements(s->'sessions') session where session->>'id'=credit->>'sessionId' and session->>'status'='completed' and session->>'finished'=credit->>'at')) then raise exception 'Study credit does not match a completed session; repair it on the original device before import' using errcode='22023';end if;
 if s is not null and exists(select 1 from jsonb_array_elements(s->'credits') credit group by credit->>'sessionId' having count(*)>1) then raise exception 'Duplicate device credit cannot be imported' using errcode='22023';end if;
 fingerprint:=encode(sha256(payload::text::bytea),'hex');
 select * into receipt from public.mobile_device_imports where owner=student and mobile_device_imports.import_id=import_id;
 if found then if receipt.fingerprint<>fingerprint then raise exception 'Import receipt was used for different data' using errcode='22023';end if;return receipt.result;end if;
 result:=jsonb_build_object('courses',jsonb_array_length(a->'courses'),'periods',jsonb_array_length(a->'periods'),'series',jsonb_array_length(p->'series'),'deadlines',jsonb_array_length(p->'deadlines'),'gradingRules',jsonb_array_length(g->'rules'),'studySessions',coalesce(jsonb_array_length(s->'sessions'),0),'studyCredits',coalesce(jsonb_array_length(s->'credits'),0),'unsupported','Device rooms and unsynced operation receipts cannot be imported. They remain on the original device.','message','Personal records receive new IDs. Your original device workspace remains available for recovery.');
 if preview_only then return result;end if;
 perform pg_advisory_xact_lock(hashtextextended(student::text,0));
 mapping:=jsonb_build_object(source,student::text);
 for ident in select value->>'id' from jsonb_array_elements((a->'periods')||(a->'courses')||(p->'series')||(p->'deadlines')||(g->'rules')||coalesce(s->'sessions','[]')) loop
  if ident is null or ident='' or mapping ? ident then raise exception 'Device identifiers are missing or duplicated' using errcode='22023';end if;
  mapping:=mapping||jsonb_build_object(ident,gen_random_uuid()::text);
 end loop;
 for ident in select value->>'setId' from jsonb_array_elements(coalesce(s->'sessions','[]')) loop
  if ident is not null and ident<>'' and not mapping ? ident then mapping:=mapping||jsonb_build_object(ident,gen_random_uuid()::text);end if;
 end loop;
 for ident in select value->>'id' from jsonb_array_elements(coalesce(s->'credits','[]')) loop
  if ident is not null and ident<>'' and not mapping ? ident then mapping:=mapping||jsonb_build_object(ident,gen_random_uuid()::text);end if;
 end loop;
 a:=public.mobile_remap_json(a,mapping);p:=public.mobile_remap_json(p,mapping);g:=public.mobile_remap_json(g,mapping);s:=public.mobile_remap_json(s,mapping);
 select document into da from public.mobile_academics where owner=student for update;
 da:=coalesce(da,jsonb_build_object('owner',student,'revision',0,'courses','[]'::jsonb,'periods','[]'::jsonb,'receipts','{}'::jsonb));
 da:=da||jsonb_build_object('courses',(da->'courses')||(a->'courses'),'periods',(da->'periods')||(a->'periods'),'revision',(da->>'revision')::integer+1);
 insert into public.mobile_academics values(student,da,now()) on conflict(owner) do update set document=da,updated_at=now();
 select document into dp from public.mobile_planner where owner=student for update;
 dp:=coalesce(dp,jsonb_build_object('owner',student,'revision',0,'series','[]'::jsonb,'deadlines','[]'::jsonb,'attendance','{}'::jsonb,'receipts','{}'::jsonb));
 dp:=dp||jsonb_build_object('series',(dp->'series')||(p->'series'),'deadlines',(dp->'deadlines')||(p->'deadlines'),'attendance',coalesce(dp->'attendance','{}')||coalesce(p->'attendance','{}'),'revision',(dp->>'revision')::integer+1);
 insert into public.mobile_planner values(student,dp,now()) on conflict(owner) do update set document=dp,updated_at=now();
 select document into dg from public.mobile_grading where owner=student for update;
 dg:=coalesce(dg,jsonb_build_object('owner',student,'revision',0,'rules','[]'::jsonb,'courses','{}'::jsonb,'goals','{}'::jsonb,'defaultRule','','receipts','{}'::jsonb));
 dg:=dg||jsonb_build_object('rules',(dg->'rules')||(g->'rules'),'courses',(dg->'courses')||(g->'courses'),'goals',(dg->'goals')||(g->'goals'),'revision',(dg->>'revision')::integer+1);
 insert into public.mobile_grading values(student,dg,now()) on conflict(owner) do update set document=dg,updated_at=now();
 if s is not null then
  select document into ds from public.mobile_study where owner=student for update;
  ds:=coalesce(ds,jsonb_build_object('owner',student,'sessions','[]'::jsonb,'credits','[]'::jsonb,'goal',100,'reminder',false,'preferenceRevision',0));
  s:=jsonb_set(s,'{sessions}',coalesce((select jsonb_agg(case when value->>'status' in ('running','paused') then value||jsonb_build_object('status','ended','finished',extract(epoch from now())*1000,'resumed',null,'expiry',null) else value end) from jsonb_array_elements(s->'sessions')),'[]'));
  ds:=ds||jsonb_build_object('sessions',(ds->'sessions')||(s->'sessions'),'credits',(ds->'credits')||(s->'credits'));
  insert into public.mobile_study values(student,ds,now()) on conflict(owner) do update set document=ds,updated_at=now();
 end if;
 result:=result||jsonb_build_object('complete',true,'receipt',import_id);
 insert into public.mobile_device_imports(owner,import_id,fingerprint,result) values(student,import_id,fingerprint,result);
 return result;
end;$$;
revoke all on function public.mobile_import_device(jsonb,uuid,boolean) from public;
grant execute on function public.mobile_import_device(jsonb,uuid,boolean) to authenticated;
commit;
